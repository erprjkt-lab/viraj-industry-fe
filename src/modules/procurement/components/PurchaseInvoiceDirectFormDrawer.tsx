import { DeleteOutlined, PlusOutlined } from '@ant-design/icons'
import { App, Button, DatePicker, Form, Input, InputNumber, Select } from 'antd'
import dayjs from 'dayjs'
import type { FC } from 'react'
import { getErrorMessage } from '@/api/client'
import { deferMount } from '@/components/ui/deferMount'
import { FormDrawer } from '@/components/ui/FormDrawer'
import { FormSection } from '@/components/ui/FormSection'
import { ItemGridHeader } from '@/components/ui/ItemGridHeader'
import { usePagedLookup } from '@/hooks/usePagedLookup'
import { useSuppliers } from '@/modules/masters/hooks/useSuppliers'
import type { PurchaseInvoiceItemPayload } from '@/types/api/procurement'
import { useProcurementItems } from '../hooks/useProcurementItems'
import { useCreatePurchaseInvoice } from '../hooks/usePurchaseInvoices'

interface ItemRowValues {
  itemId: string
  qty: number
  rate: number
  discountPercent?: number
  taxPercent?: number
  itemRemark?: string
}

interface FormValues {
  invoiceDate: dayjs.Dayjs
  supplierId: string
  supplierInvoiceNo?: string
  supplierInvoiceDate?: dayjs.Dayjs
  remarks?: string
  items: ItemRowValues[]
}

const GRID = 'minmax(220px, 2.2fr) 90px 90px 70px 70px minmax(120px, 1fr) 32px'

export interface PurchaseInvoiceDirectFormDrawerProps {
  open: boolean
  onClose: () => void
}

// Direct bill with no GRN behind it (service, freight, ...). ERP-BE never moves
// stock for it — it is purely an accounts-payable record.
const PurchaseInvoiceDirectFormDrawerInner: FC<PurchaseInvoiceDirectFormDrawerProps> = ({
  open,
  onClose,
}) => {
  const { message } = App.useApp()
  const [form] = Form.useForm<FormValues>()

  const { data: suppliers, select: suppliersSelect } = usePagedLookup(useSuppliers)
  const { data: items, select: itemsSelect } = useProcurementItems(false)
  const { mutateAsync: createInvoice, isPending } = useCreatePurchaseInvoice()

  const supplierOptions = suppliers.map(s => ({ label: `${s.code} — ${s.name}`, value: s.id }))
  const itemOptions = items.map(i => ({ label: `${i.code} — ${i.name}`, value: i.id }))

  const handleClose = () => {
    form.resetFields()
    onClose()
  }

  const handleSubmit = async () => {
    let values: FormValues
    try {
      values = await form.validateFields()
    } catch {
      return
    }

    const lines: PurchaseInvoiceItemPayload[] = []
    for (const row of values.items) {
      const item = items.find(i => i.id === row.itemId)
      if (!item?.uomId) {
        message.error(`${item?.name ?? 'An item'} has no UOM on its item master`)
        return
      }
      lines.push({
        item_id: Number(row.itemId),
        uom_id: Number(item.uomId),
        qty: row.qty,
        rate: row.rate,
        discount_percent: row.discountPercent ?? 0,
        tax_percent: row.taxPercent ?? 0,
        item_remark: row.itemRemark || null,
      })
    }

    try {
      await createInvoice({
        supplier_id: Number(values.supplierId),
        invoice_date: values.invoiceDate.format('YYYY-MM-DD'),
        supplier_invoice_no: values.supplierInvoiceNo || null,
        supplier_invoice_date: values.supplierInvoiceDate?.format('YYYY-MM-DD') ?? null,
        remarks: values.remarks || null,
        items: lines,
      })
      message.success('Purchase invoice created')
      handleClose()
    } catch (error) {
      message.error(getErrorMessage(error))
    }
  }

  return (
    <FormDrawer
      title="New Purchase Invoice — Direct"
      open={open}
      width={960}
      onClose={handleClose}
      onSubmit={handleSubmit}
      submitting={isPending}
      submitText="Create Invoice"
    >
      <Form
        form={form}
        layout="vertical"
        initialValues={{ invoiceDate: dayjs(), items: [{ discountPercent: 0, taxPercent: 0 }] }}
      >
        <FormSection title="Invoice Details">
          <div className="erp-form-grid">
            <Form.Item
              label="Invoice Date"
              name="invoiceDate"
              rules={[{ required: true, message: 'Required' }]}
            >
              <DatePicker style={{ width: '100%' }} />
            </Form.Item>
            <Form.Item
              label="Supplier"
              name="supplierId"
              rules={[{ required: true, message: 'Required' }]}
            >
              <Select
                placeholder="Select supplier"
                {...suppliersSelect}
                options={supplierOptions}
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

        <FormSection title="Items">
          <Form.List
            name="items"
            rules={[
              {
                validator: async (_, v) => {
                  if (!v || v.length === 0) throw new Error('Add at least one item')
                },
              },
            ]}
          >
            {(fields, { add, remove }, { errors }) => (
              <>
                <div style={{ overflowX: 'auto', maxWidth: '100%', paddingBottom: 4 }}>
                  <div style={{ minWidth: 760 }}>
                    <ItemGridHeader
                      template={GRID}
                      labels={['Item', 'Qty', 'Rate', 'Disc %', 'Tax %', 'Remark', '']}
                    />
                    {fields.map(field => (
                      <div
                        key={field.key}
                        className="erp-item-grid"
                        style={{
                          display: 'grid',
                          gridTemplateColumns: GRID,
                          gap: '0 8px',
                          alignItems: 'start',
                        }}
                      >
                        <Form.Item
                          name={[field.name, 'itemId']}
                          rules={[{ required: true, message: 'Required' }]}
                        >
                          <Select
                            placeholder="Select item"
                            options={itemOptions}
                            {...itemsSelect}
                            showSearch
                            filterOption={(input, option) =>
                              String(option?.label ?? '')
                                .toLowerCase()
                                .includes(input.toLowerCase())
                            }
                          />
                        </Form.Item>
                        <Form.Item
                          name={[field.name, 'qty']}
                          rules={[{ required: true, message: 'Required' }]}
                        >
                          <InputNumber placeholder="Qty" min={0.0001} style={{ width: '100%' }} />
                        </Form.Item>
                        <Form.Item
                          name={[field.name, 'rate']}
                          rules={[{ required: true, message: 'Required' }]}
                        >
                          <InputNumber placeholder="Rate" min={0} style={{ width: '100%' }} />
                        </Form.Item>
                        <Form.Item name={[field.name, 'discountPercent']}>
                          <InputNumber min={0} max={100} style={{ width: '100%' }} />
                        </Form.Item>
                        <Form.Item name={[field.name, 'taxPercent']}>
                          <InputNumber min={0} style={{ width: '100%' }} />
                        </Form.Item>
                        <Form.Item name={[field.name, 'itemRemark']}>
                          <Input placeholder="Remark" />
                        </Form.Item>
                        <Button
                          type="text"
                          danger
                          icon={<DeleteOutlined />}
                          onClick={() => remove(field.name)}
                        />
                      </div>
                    ))}
                  </div>
                </div>
                <Form.ErrorList errors={errors} />
                <Button
                  type="dashed"
                  icon={<PlusOutlined />}
                  onClick={() => add({ discountPercent: 0, taxPercent: 0 })}
                  style={{ width: '100%', marginTop: 8 }}
                >
                  Add Item
                </Button>
              </>
            )}
          </Form.List>
        </FormSection>
      </Form>
    </FormDrawer>
  )
}

export const PurchaseInvoiceDirectFormDrawer = deferMount(PurchaseInvoiceDirectFormDrawerInner)
