import { App, DatePicker, Form, Input, InputNumber, Select, Typography } from 'antd'
import type { TableColumnsType } from 'antd'
import dayjs from 'dayjs'
import type { FC } from 'react'
import { useState } from 'react'
import { getErrorMessage } from '@/api/client'
import { DataTable } from '@/components/ui/DataTable'
import { FormDrawer } from '@/components/ui/FormDrawer'
import { FormSection } from '@/components/ui/FormSection'
import type { SalesInvoiceFromChallanItemPayload } from '@/types/api/sales'
import type { DeliveryChallanItemRow } from '@/types/sales'
import { useDeliveryChallanItems } from '../hooks/useDeliveryChallans'
import { useCreateSalesInvoiceFromChallan } from '../hooks/useSalesInvoices'
import { InvoiceTransportFields, toTransportPayload } from './InvoiceTransportFields'
import type { InvoiceTransportValues } from './InvoiceTransportFields'
import { formatDateTime } from '@/utils/date'
import { deferMount } from '@/components/ui/deferMount'

interface HeaderValues extends InvoiceTransportValues {
  invoiceDate: dayjs.Dayjs
  remarks?: string
}

/** What the user typed for one challan line, keyed by challan item id. */
interface LineEdit {
  qty: number
  rate?: number
  itemRemark?: string
}

export interface SalesInvoiceFromChallanDrawerProps {
  open: boolean
  onClose: () => void
}

const SalesInvoiceFromChallanDrawerInner: FC<SalesInvoiceFromChallanDrawerProps> = ({
  open,
  onClose,
}) => {
  const { message } = App.useApp()
  const [form] = Form.useForm<HeaderValues>()
  const [partyId, setPartyId] = useState<string>()
  const [edits, setEdits] = useState<Record<string, LineEdit>>({})

  // The BE derives the invoice header (customer, GST) from the challan lines,
  // so this only needs the dispatched lines that still have something to bill —
  // narrowed to those on ERP-BE (`pending_billing`), not after they arrive.
  // ponytail: the customer list comes from the newest 200 billable lines; a
  // customer whose lines are all older than that won't be listed until then.
  const { data: billableLines, isLoading } = useDeliveryChallanItems({
    status: 'DISPATCHED',
    pendingBilling: true,
    perPage: 200,
  })
  // One invoice belongs to one customer, so its lines are loaded for that
  // customer alone — none of them crowded out by other customers' lines.
  const { data: partyLines, isFetching: loadingPartyLines } = useDeliveryChallanItems(
    { status: 'DISPATCHED', pendingBilling: true, partyId, perPage: 200 },
    !!partyId,
  )
  const { mutateAsync: createInvoice, isPending } = useCreateSalesInvoiceFromChallan()

  const partyOptions = Array.from(
    new Map(billableLines.map(l => [l.partyId, l.partyName ?? l.partyId])).entries(),
  ).map(([value, label]) => ({ value, label }))

  // Filtered by customer as well: while another customer's lines load, the
  // previous customer's stay in the cache and must not be billable here.
  const visibleLines = partyId ? partyLines.filter(l => l.partyId === partyId) : []

  const setEdit = (id: string, patch: Partial<LineEdit>) =>
    setEdits(prev => ({ ...prev, [id]: { ...(prev[id] ?? { qty: 0 }), ...patch } }))

  const handleClose = () => {
    form.resetFields()
    setPartyId(undefined)
    setEdits({})
    onClose()
  }

  const handleSubmit = async () => {
    const header = await form.validateFields()

    const items: SalesInvoiceFromChallanItemPayload[] = visibleLines
      .filter(line => (edits[line.id]?.qty ?? 0) > 0)
      .map(line => ({
        delivery_challan_item_id: Number(line.id),
        qty: edits[line.id].qty,
        rate: edits[line.id].rate ?? null,
        item_remark: edits[line.id].itemRemark || null,
      }))

    if (items.length === 0) {
      message.error('Enter a billing quantity for at least one challan line')
      return
    }

    try {
      await createInvoice({
        ...toTransportPayload(header),
        invoice_date: header.invoiceDate.format('YYYY-MM-DD'),
        remarks: header.remarks || null,
        items,
      })
      message.success('Sales invoice created from delivery challan')
      handleClose()
    } catch (error) {
      message.error(getErrorMessage(error))
    }
  }

  const columns: TableColumnsType<DeliveryChallanItemRow> = [
    { title: 'Challan #', dataIndex: 'challanNumber', key: 'challanNumber', width: 150 },
    {
      title: 'Date',
      dataIndex: 'challanDate',
      key: 'challanDate',
      width: 110,
      render: formatDateTime,
    },
    {
      title: 'Item',
      key: 'item',
      render: (_, r) => (r.itemCode ? `${r.itemCode} — ${r.itemName}` : (r.itemName ?? r.itemId)),
    },
    { title: 'UOM', dataIndex: 'uomName', key: 'uomName', width: 80, render: v => v ?? '—' },
    {
      title: 'Pending Qty',
      key: 'pendingQty',
      width: 110,
      align: 'right',
      render: (_, r) => r.dispatchQty - r.billedQty,
    },
    {
      title: 'Bill Qty',
      key: 'qty',
      width: 120,
      render: (_, r) => (
        <InputNumber
          min={0}
          max={r.dispatchQty - r.billedQty}
          value={edits[r.id]?.qty || undefined}
          onChange={v => setEdit(r.id, { qty: v ?? 0 })}
          style={{ width: '100%' }}
        />
      ),
    },
    {
      title: 'Rate',
      key: 'rate',
      width: 120,
      render: (_, r) => (
        <InputNumber
          min={0}
          placeholder={String(r.rate)}
          value={edits[r.id]?.rate}
          onChange={v => setEdit(r.id, { rate: v ?? undefined })}
          style={{ width: '100%' }}
        />
      ),
    },
    {
      title: 'Remark',
      key: 'itemRemark',
      render: (_, r) => (
        <Input
          value={edits[r.id]?.itemRemark}
          onChange={e => setEdit(r.id, { itemRemark: e.target.value })}
        />
      ),
    },
  ]

  return (
    <FormDrawer
      title="New Sales Invoice — From Delivery Challan"
      open={open}
      width={1100}
      onClose={handleClose}
      onSubmit={handleSubmit}
      submitting={isPending}
      submitText="Create Invoice"
    >
      <Form form={form} layout="vertical" initialValues={{ invoiceDate: dayjs() }}>
        <FormSection title="Invoice Details">
          <div className="erp-form-grid">
            <Form.Item
              label="Invoice Date"
              name="invoiceDate"
              rules={[{ required: true, message: 'Required' }]}
            >
              <DatePicker style={{ width: '100%' }} />
            </Form.Item>
            <Form.Item label="Customer" required>
              <Select
                placeholder="Pick the customer whose challans to bill"
                options={partyOptions}
                loading={isLoading}
                value={partyId}
                onChange={value => {
                  setPartyId(value)
                  setEdits({})
                }}
                allowClear
                showSearch
                filterOption={(input, option) =>
                  String(option?.label ?? '')
                    .toLowerCase()
                    .includes(input.toLowerCase())
                }
              />
            </Form.Item>
          </div>
          <InvoiceTransportFields />
          <Form.Item label="Remarks" name="remarks">
            <Input.TextArea rows={2} />
          </Form.Item>
        </FormSection>

        <FormSection
          title="Unbilled Challan Lines"
          description="Leave Rate blank to bill at the challan rate."
        >
          {!partyId ? (
            <Typography.Text type="secondary">
              Select a customer to list their unbilled delivery challan lines.
            </Typography.Text>
          ) : (
            <DataTable<DeliveryChallanItemRow>
              columns={columns}
              dataSource={visibleLines}
              rowKey="id"
              loading={loadingPartyLines}
              pagination={false}
              size="small"
              locale={{ emptyText: 'No unbilled challan lines for this customer.' }}
            />
          )}
        </FormSection>
      </Form>
    </FormDrawer>
  )
}

export const SalesInvoiceFromChallanDrawer = deferMount(SalesInvoiceFromChallanDrawerInner)
