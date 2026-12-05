import { DeleteOutlined, PlusOutlined } from '@ant-design/icons'
import {
  App,
  Button,
  Card,
  Col,
  DatePicker,
  Form,
  Input,
  InputNumber,
  Row,
  Select,
  Space,
} from 'antd'
import dayjs from 'dayjs'
import type { FC } from 'react'
import { useEffect } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { usePagePermission } from '@/hooks/usePagePermission'
import { FormSection } from '@/components/ui/FormSection'
import { PageHeader } from '@/components/ui/PageHeader'
import { useProcurementItems } from '@/modules/procurement/hooks/useProcurementItems'
import { useSalesCustomers } from '../hooks/useSalesCustomers'
import { useCreateSalesOrder, useSalesOrder, useUpdateSalesOrder } from '../hooks/useSalesOrders'
import type { SalesOrderItemInput } from '../hooks/useSalesOrders'
import { getErrorMessage } from '@/api/client'
import { savedItemLabels, savedLabels, usePagedLookup } from '@/hooks/usePagedLookup'

interface ItemRowValues {
  itemId: string
  qty: number
  rate: number
  discountPercent?: number
  taxPercent?: number
  committedDate?: dayjs.Dayjs
  itemRemark?: string
}

interface OrderFormValues {
  orderDate: dayjs.Dayjs
  partyId: string
  customerPoNo?: string
  customerPoDate?: dayjs.Dayjs
  gstin?: string
  partyStateCode?: string
  remarks?: string
  items: ItemRowValues[]
}

export const SalesOrderForm: FC = () => {
  const { id } = useParams()
  const isEdit = !!id
  // Creating needs `write` on this module, saving an existing record `modify`.
  const { canWrite, canModify } = usePagePermission()
  const canSave = isEdit ? canModify : canWrite
  const navigate = useNavigate()
  const { message } = App.useApp()
  const [form] = Form.useForm<OrderFormValues>()

  const { data: existing, isLoading } = useSalesOrder(id)
  const { data: customers, select: customersSelect } = usePagedLookup(useSalesCustomers, {
    saved: savedLabels([[existing?.partyId, existing?.partyName]]),
  })
  const { data: items, select: itemsSelect } = useProcurementItems(
    false,
    true,
    undefined,
    savedItemLabels(existing?.items),
  )
  const { mutateAsync: create, isPending: creating } = useCreateSalesOrder()
  const { mutateAsync: update, isPending: updating } = useUpdateSalesOrder()

  const customerOptions = customers.map(c => ({ label: `${c.code} — ${c.name}`, value: c.id }))
  const itemOptions = items.map(i => ({ label: `${i.code} — ${i.name}`, value: i.id }))
  // One order line per item — exclude whatever's already picked on another
  // row so the same item can't be added twice.
  const watchedItems = Form.useWatch('items', form) as ItemRowValues[] | undefined

  useEffect(() => {
    if (!existing) return
    form.setFieldsValue({
      orderDate: dayjs(existing.orderDate),
      partyId: String(existing.partyId),
      customerPoNo: existing.customerPoNo ?? undefined,
      customerPoDate: existing.customerPoDate ? dayjs(existing.customerPoDate) : undefined,
      gstin: existing.gstin ?? undefined,
      partyStateCode: existing.partyStateCode ?? undefined,
      remarks: existing.remarks ?? undefined,
      items: existing.items.map(item => ({
        itemId: String(item.itemId),
        qty: item.qty,
        rate: item.rate,
        discountPercent: item.discountPercent,
        taxPercent: item.taxPercent,
        committedDate: item.committedDate ? dayjs(item.committedDate) : undefined,
        itemRemark: item.itemRemark ?? undefined,
      })),
    })
  }, [existing, form])

  // A line kept from the saved record keeps the uom it was saved with: its
  // item can sit past what the item picker has loaded, leaving no uom to
  // read from the list — and ERP-BE requires one on every line.
  const savedUomId = (itemId: string) =>
    [...(existing?.items ?? [])].find(saved => String(saved.itemId) === String(itemId))?.uomId

  const handleFinish = async (values: OrderFormValues) => {
    const itemRows: SalesOrderItemInput[] = values.items.map(row => {
      const item = items.find(i => i.id === row.itemId)
      return {
        itemId: row.itemId,
        uomId: item?.uomId ?? savedUomId(row.itemId) ?? null,
        qty: row.qty,
        rate: row.rate,
        discountPercent: row.discountPercent ?? null,
        taxPercent: row.taxPercent ?? null,
        committedDate: row.committedDate ? row.committedDate.format('YYYY-MM-DD') : null,
        itemRemark: row.itemRemark ?? null,
      }
    })

    const input = {
      partyId: values.partyId,
      partyStateCode: values.partyStateCode ?? null,
      gstin: values.gstin ?? null,
      orderDate: values.orderDate.format('YYYY-MM-DD'),
      customerPoNo: values.customerPoNo ?? null,
      customerPoDate: values.customerPoDate ? values.customerPoDate.format('YYYY-MM-DD') : null,
      remarks: values.remarks ?? null,
      items: itemRows,
    }

    try {
      if (isEdit) await update({ id, input })
      else await create(input)
      message.success(isEdit ? 'Sales order updated' : 'Sales order created')
      navigate('/sales/orders')
    } catch (error) {
      message.error(getErrorMessage(error))
    }
  }

  return (
    <div>
      <PageHeader
        title={isEdit ? `Edit ${existing?.orderNumber ?? 'Sales Order'}` : 'New Sales Order'}
        subtitle="Direct sales order (not created from a quotation)"
        breadcrumbs={[
          { label: 'Sales' },
          { label: 'Sales Order', href: '/sales/orders' },
          { label: isEdit ? 'Edit' : 'New' },
        ]}
        actions={
          <Space>
            <Button onClick={() => navigate('/sales/orders')}>Cancel</Button>
            {canSave && (
              <Button type="primary" loading={creating || updating} onClick={() => form.submit()}>
                {isEdit ? 'Save Changes' : 'Save Sales Order'}
              </Button>
            )}
          </Space>
        }
      />

      <Card loading={isEdit && isLoading}>
        <Form
          form={form}
          layout="vertical"
          onFinish={handleFinish}
          initialValues={{ orderDate: dayjs(), items: [{ discountPercent: 0, taxPercent: 0 }] }}
        >
          <FormSection title="Order Details">
            <Row gutter={24}>
              <Col xs={24} sm={12} md={6}>
                <Form.Item
                  label="Order Date"
                  name="orderDate"
                  rules={[{ required: true, message: 'Required' }]}
                >
                  <DatePicker style={{ width: '100%' }} />
                </Form.Item>
              </Col>
              <Col xs={24} sm={12} md={10}>
                <Form.Item
                  label="Customer"
                  name="partyId"
                  rules={[{ required: true, message: 'Required' }]}
                >
                  <Select
                    placeholder="Select customer"
                    {...customersSelect}
                    options={customerOptions}
                    showSearch
                    filterOption={(input, option) =>
                      String(option?.label ?? '')
                        .toLowerCase()
                        .includes(input.toLowerCase())
                    }
                  />
                </Form.Item>
              </Col>
              <Col xs={24} sm={12} md={4}>
                <Form.Item label="Customer PO No" name="customerPoNo">
                  <Input />
                </Form.Item>
              </Col>
              <Col xs={24} sm={12} md={4}>
                <Form.Item label="Customer PO Date" name="customerPoDate">
                  <DatePicker style={{ width: '100%' }} />
                </Form.Item>
              </Col>
              <Col xs={24} sm={12} md={6}>
                <Form.Item label="GSTIN" name="gstin">
                  <Input placeholder="Customer GSTIN" />
                </Form.Item>
              </Col>
              <Col xs={24} sm={12} md={6}>
                <Form.Item label="State Code" name="partyStateCode">
                  <Input maxLength={2} placeholder="e.g. 24" />
                </Form.Item>
              </Col>
            </Row>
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
                  <div
                    style={{
                      overflowX: 'auto',
                      maxWidth: '100%',
                      WebkitOverflowScrolling: 'touch',
                      paddingBottom: 4,
                    }}
                  >
                    <div style={{ minWidth: 780 }}>
                      {fields.map(field => {
                        const selectedElsewhere = new Set(
                          (watchedItems ?? [])
                            .filter((_, idx) => idx !== field.name)
                            .map(row => row?.itemId)
                            .filter(Boolean),
                        )
                        const rowItemOptions = itemOptions.filter(
                          opt => !selectedElsewhere.has(opt.value),
                        )
                        return (
                          <div
                            key={field.key}
                            style={{
                              display: 'grid',
                              gridTemplateColumns: '2fr 90px 90px 90px 90px 140px 1fr 32px',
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
                                {...itemsSelect}
                                options={rowItemOptions}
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
                              <InputNumber
                                placeholder="Qty"
                                min={0.0001}
                                style={{ width: '100%' }}
                              />
                            </Form.Item>
                            <Form.Item
                              name={[field.name, 'rate']}
                              rules={[{ required: true, message: 'Required' }]}
                            >
                              <InputNumber placeholder="Rate" min={0} style={{ width: '100%' }} />
                            </Form.Item>
                            <Form.Item name={[field.name, 'discountPercent']}>
                              <InputNumber
                                placeholder="Disc %"
                                min={0}
                                max={100}
                                style={{ width: '100%' }}
                              />
                            </Form.Item>
                            <Form.Item name={[field.name, 'taxPercent']}>
                              <InputNumber placeholder="Tax %" min={0} style={{ width: '100%' }} />
                            </Form.Item>
                            <Form.Item name={[field.name, 'committedDate']}>
                              <DatePicker placeholder="Committed" style={{ width: '100%' }} />
                            </Form.Item>
                            <Form.Item name={[field.name, 'itemRemark']}>
                              <Input placeholder="Remarks" />
                            </Form.Item>
                            <Button
                              type="text"
                              danger
                              icon={<DeleteOutlined />}
                              onClick={() => remove(field.name)}
                            />
                          </div>
                        )
                      })}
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
      </Card>
    </div>
  )
}
