import { App, DatePicker, Form, Input, InputNumber, Select, Typography } from 'antd'
import type { TableColumnsType } from 'antd'
import dayjs from 'dayjs'
import type { FC } from 'react'
import { useState } from 'react'
import { getErrorMessage } from '@/api/client'
import { DataTable } from '@/components/ui/DataTable'
import { deferMount } from '@/components/ui/deferMount'
import { FormDrawer } from '@/components/ui/FormDrawer'
import { FormSection } from '@/components/ui/FormSection'
import { usePagedLookup } from '@/hooks/usePagedLookup'
import { useSuppliers } from '@/modules/masters/hooks/useSuppliers'
import type { PurchaseInvoiceFromGrnItemPayload } from '@/types/api/procurement'
import type { GrnItemRow } from '@/types/procurement'
import { formatDateTime } from '@/utils/date'
import { useGrnItems } from '../hooks/usePurchaseGrns'
import { useCreatePurchaseInvoiceFromGrn } from '../hooks/usePurchaseInvoices'

// GrnItem::LINE_STATUS_STOCK_POSTED — QC accepted something on the line.
const GRN_LINE_STOCK_POSTED = '3'

interface HeaderValues {
  invoiceDate: dayjs.Dayjs
  supplierInvoiceNo?: string
  supplierInvoiceDate?: dayjs.Dayjs
  remarks?: string
}

/** What the user typed for one GRN line, keyed by grn item id. */
interface LineEdit {
  qty: number
  rate?: number
  discountPercent?: number
  taxPercent?: number
  itemRemark?: string
}

export interface PurchaseInvoiceFromGrnDrawerProps {
  open: boolean
  onClose: () => void
}

const PurchaseInvoiceFromGrnDrawerInner: FC<PurchaseInvoiceFromGrnDrawerProps> = ({
  open,
  onClose,
}) => {
  const { message } = App.useApp()
  const [form] = Form.useForm<HeaderValues>()
  const [supplierId, setSupplierId] = useState<string>()
  const [edits, setEdits] = useState<Record<string, LineEdit>>({})

  const { data: suppliers, select: suppliersSelect } = usePagedLookup(useSuppliers)
  // Only lines with accepted qty still to bill, narrowed on ERP-BE.
  // ponytail: 200 billable lines per supplier, no paging — add it if a supplier outgrows that.
  const { data: grnLines, isLoading } = useGrnItems(
    { supplierId, status: GRN_LINE_STOCK_POSTED, pendingBilling: true, perPage: 200 },
    !!supplierId,
  )
  const { mutateAsync: createInvoice, isPending } = useCreatePurchaseInvoiceFromGrn()

  const supplierOptions = suppliers.map(s => ({ label: `${s.code} — ${s.name}`, value: s.id }))
  const visibleLines = supplierId ? grnLines : []
  // Rounded to ERP-BE's 4 decimals, so float noise can't cap Bill Qty just under it.
  const pendingQty = (line: GrnItemRow) =>
    Math.round(((line.acceptedQty ?? 0) - line.billedQty) * 10000) / 10000

  const setEdit = (id: string, patch: Partial<LineEdit>) =>
    setEdits(prev => ({ ...prev, [id]: { ...(prev[id] ?? { qty: 0 }), ...patch } }))

  const handleClose = () => {
    form.resetFields()
    setSupplierId(undefined)
    setEdits({})
    onClose()
  }

  const handleSubmit = async () => {
    const header = await form.validateFields()

    const items: PurchaseInvoiceFromGrnItemPayload[] = visibleLines
      .filter(line => (edits[line.id]?.qty ?? 0) > 0)
      .map(line => {
        const edit = edits[line.id]
        return {
          grn_item_id: Number(line.id),
          qty: edit.qty,
          rate: edit.rate ?? null,
          discount_percent: edit.discountPercent ?? null,
          tax_percent: edit.taxPercent ?? null,
          item_remark: edit.itemRemark || null,
        }
      })

    if (items.length === 0) {
      message.error('Enter a billing quantity for at least one GRN line')
      return
    }

    try {
      await createInvoice({
        invoice_date: header.invoiceDate.format('YYYY-MM-DD'),
        supplier_invoice_no: header.supplierInvoiceNo || null,
        supplier_invoice_date: header.supplierInvoiceDate?.format('YYYY-MM-DD') ?? null,
        remarks: header.remarks || null,
        items,
      })
      message.success('Purchase invoice created from GRN')
      handleClose()
    } catch (error) {
      message.error(getErrorMessage(error))
    }
  }

  const columns: TableColumnsType<GrnItemRow> = [
    { title: 'GRN #', dataIndex: 'grnNo', key: 'grnNo', width: 140 },
    { title: 'Date', dataIndex: 'grnDate', key: 'grnDate', width: 110, render: formatDateTime },
    { title: 'PO #', dataIndex: 'poNumber', key: 'poNumber', width: 130, render: v => v ?? '—' },
    {
      title: 'Item',
      key: 'item',
      render: (_, r) => (r.itemCode ? `${r.itemCode} — ${r.itemName}` : (r.itemName ?? r.itemId)),
    },
    {
      title: 'Batch / Heat',
      key: 'lot',
      width: 120,
      render: (_, r) => [r.batchNo, r.heatNo].filter(Boolean).join(' / ') || '—',
    },
    { title: 'Accepted', dataIndex: 'acceptedQty', key: 'acceptedQty', width: 90, align: 'right' },
    {
      title: 'Pending Qty',
      key: 'pendingQty',
      width: 100,
      align: 'right',
      render: (_, r) => pendingQty(r),
    },
    {
      title: 'Bill Qty',
      key: 'qty',
      width: 100,
      render: (_, r) => (
        <InputNumber
          min={0}
          max={pendingQty(r)}
          value={edits[r.id]?.qty || undefined}
          onChange={v => setEdit(r.id, { qty: v ?? 0 })}
          style={{ width: '100%' }}
        />
      ),
    },
    {
      title: 'Rate',
      key: 'rate',
      width: 100,
      render: (_, r) => (
        <InputNumber
          min={0}
          placeholder={r.rate != null ? String(r.rate) : undefined}
          value={edits[r.id]?.rate}
          onChange={v => setEdit(r.id, { rate: v ?? undefined })}
          style={{ width: '100%' }}
        />
      ),
    },
    {
      title: 'Disc %',
      key: 'discountPercent',
      width: 80,
      render: (_, r) => (
        <InputNumber
          min={0}
          max={100}
          value={edits[r.id]?.discountPercent}
          onChange={v => setEdit(r.id, { discountPercent: v ?? undefined })}
          style={{ width: '100%' }}
        />
      ),
    },
    {
      title: 'Tax %',
      key: 'taxPercent',
      width: 80,
      render: (_, r) => (
        <InputNumber
          min={0}
          value={edits[r.id]?.taxPercent}
          onChange={v => setEdit(r.id, { taxPercent: v ?? undefined })}
          style={{ width: '100%' }}
        />
      ),
    },
    {
      title: 'Remark',
      key: 'itemRemark',
      width: 150,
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
      title="New Purchase Invoice — From GRN"
      open={open}
      width={1200}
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
            <Form.Item label="Supplier" required>
              <Select
                placeholder="Pick the supplier whose GRNs to bill"
                {...suppliersSelect}
                options={supplierOptions}
                value={supplierId}
                onChange={value => {
                  setSupplierId(value)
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
            <Form.Item label="Supplier Invoice No" name="supplierInvoiceNo">
              <Input />
            </Form.Item>
            <Form.Item label="Supplier Invoice Date" name="supplierInvoiceDate">
              <DatePicker style={{ width: '100%' }} />
            </Form.Item>
          </div>
          <Form.Item label="Remarks" name="remarks">
            <Input.TextArea rows={2} />
          </Form.Item>
        </FormSection>

        <FormSection
          title="QC-Accepted GRN Lines"
          description="Leave Rate blank to bill at the GRN rate. Quantity already billed on another invoice is rejected by the server."
        >
          {!supplierId ? (
            <Typography.Text type="secondary">
              Select a supplier to list their QC-accepted GRN lines.
            </Typography.Text>
          ) : (
            <DataTable<GrnItemRow>
              columns={columns}
              dataSource={visibleLines}
              rowKey="id"
              loading={isLoading}
              pagination={false}
              size="small"
              locale={{ emptyText: 'No QC-accepted GRN lines for this supplier.' }}
            />
          )}
        </FormSection>
      </Form>
    </FormDrawer>
  )
}

export const PurchaseInvoiceFromGrnDrawer = deferMount(PurchaseInvoiceFromGrnDrawerInner)
