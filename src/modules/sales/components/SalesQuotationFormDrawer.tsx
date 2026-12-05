import { DeleteOutlined, PlusOutlined } from '@ant-design/icons'
import {
  Alert,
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
  Typography,
} from 'antd'
import dayjs from 'dayjs'
import type { FC } from 'react'
import { useEffect } from 'react'
import { getErrorMessage } from '@/api/client'
import { FormDrawer } from '@/components/ui/FormDrawer'
import { FormSection } from '@/components/ui/FormSection'
import { useProcurementItems } from '@/modules/procurement/hooks/useProcurementItems'
import { useSalesCustomers } from '../hooks/useSalesCustomers'
import { useSalesEnquiry } from '../hooks/useSalesEnquiries'
import {
  useCreateSalesQuotation,
  useSalesQuotation,
  useUpdateSalesQuotation,
} from '../hooks/useSalesQuotations'
import type { SalesQuotationItemInput } from '../hooks/useSalesQuotations'
import { deferMount } from '@/components/ui/deferMount'
import { savedItemLabels, savedLabels, usePagedLookup } from '@/hooks/usePagedLookup'

interface ItemRowValues {
  salesEnquiryItemId?: string | null
  itemId: string
  qty: number
  rate: number
  taxPercent?: number
  itemRemark?: string
}

const money = (n: number) => n.toFixed(2)

const SUMMARY_LINE = { display: 'flex', justifyContent: 'space-between', padding: '4px 0' }

// Mirrors SalesQuotationService: amount is before tax, tax is on that amount.
// ponytail: ignores per-line discount (not on this form); saved discounts still apply server-side.
const lineAmount = (row?: Partial<ItemRowValues>) => (row?.qty ?? 0) * (row?.rate ?? 0)

interface QuotationFormValues {
  quotationDate: dayjs.Dayjs
  validUntil?: dayjs.Dayjs
  partyId: string
  gstin?: string
  partyStateCode?: string
  remarks?: string
  items: ItemRowValues[]
}

export interface SalesQuotationFormDrawerProps {
  open: boolean
  onClose: () => void
  quotationId?: string
  sourceEnquiryId?: string
}

const SalesQuotationFormDrawerInner: FC<SalesQuotationFormDrawerProps> = ({
  open,
  onClose,
  quotationId,
  sourceEnquiryId,
}) => {
  const isEdit = !!quotationId
  const { message } = App.useApp()
  const [form] = Form.useForm<QuotationFormValues>()

  const { data: sourceEnquiry } = useSalesEnquiry(isEdit ? undefined : sourceEnquiryId)
  const { data: existing, isLoading: loadingRecord } = useSalesQuotation(quotationId)
  const { data: customers, select: customersSelect } = usePagedLookup(useSalesCustomers, {
    saved: savedLabels([
      [existing?.partyId, existing?.partyName],
      [sourceEnquiry?.partyId, sourceEnquiry?.partyName],
    ]),
  })
  const { data: items, select: itemsSelect } = useProcurementItems(false, true, undefined, {
    ...savedItemLabels(sourceEnquiry?.items),
    ...savedItemLabels(existing?.items),
  })
  const { mutateAsync: create, isPending: creating } = useCreateSalesQuotation()
  const { mutateAsync: update, isPending: updating } = useUpdateSalesQuotation()

  // Backend blocks edits once a quotation is accepted, rejected or revised (same gate as Detail).
  const isLocked =
    isEdit && !!existing && ['ACCEPTED', 'REJECTED', 'REVISED'].includes(existing.status)

  const watchedItems = Form.useWatch('items', form) as Partial<ItemRowValues>[] | undefined
  const totals = (watchedItems ?? []).reduce<{ qty: number; amount: number; tax: number }>(
    (acc, row) => {
      const amount = lineAmount(row)
      return {
        qty: acc.qty + (row?.qty ?? 0),
        amount: acc.amount + amount,
        tax: acc.tax + (amount * (row?.taxPercent ?? 0)) / 100,
      }
    },
    { qty: 0, amount: 0, tax: 0 },
  )

  const customerOptions = customers.map(c => ({ label: `${c.code} — ${c.name}`, value: c.id }))
  const itemOptions = items.map(i => ({ label: `${i.code} — ${i.name}`, value: i.id }))

  useEffect(() => {
    if (!open) return
    if (existing) {
      form.setFieldsValue({
        quotationDate: dayjs(existing.quotationDate),
        validUntil: existing.validUntil ? dayjs(existing.validUntil) : undefined,
        partyId: String(existing.partyId),
        gstin: existing.gstin ?? undefined,
        partyStateCode: existing.partyStateCode ?? undefined,
        remarks: existing.remarks ?? undefined,
        items: existing.items.map(item => ({
          salesEnquiryItemId: item.salesEnquiryItemId ? String(item.salesEnquiryItemId) : null,
          itemId: String(item.itemId),
          qty: item.qty,
          rate: item.rate,
          taxPercent: item.taxPercent,
          itemRemark: item.itemRemark ?? undefined,
        })),
      })
    } else if (sourceEnquiry) {
      // Prefill from the enquiry being quoted: customer plus one row per
      // enquiry line, each carrying its sales_enquiry_item_id so the backend
      // can close the enquiry line out when the quotation is created.
      form.setFieldsValue({
        partyId: String(sourceEnquiry.partyId),
        items: sourceEnquiry.items.map(item => ({
          salesEnquiryItemId: String(item.id),
          itemId: String(item.itemId),
          qty: item.qty,
          rate: 0,
          taxPercent: 0,
          itemRemark: item.itemRemark ?? undefined,
        })),
      })
    } else {
      form.resetFields()
    }
  }, [open, existing, sourceEnquiry, form])

  const handleClose = () => {
    form.resetFields()
    onClose()
  }

  // A line kept from the saved record keeps the uom it was saved with: its
  // item can sit past what the item picker has loaded, leaving no uom to
  // read from the list — and ERP-BE requires one on every line.
  const savedUomId = (itemId: string) =>
    [...(existing?.items ?? []), ...(sourceEnquiry?.items ?? [])].find(
      saved => String(saved.itemId) === String(itemId),
    )?.uomId

  const handleSubmit = async () => {
    if (isLocked) return
    const values = await form.validateFields()

    const itemRows: SalesQuotationItemInput[] = values.items.map(row => {
      const item = items.find(i => i.id === row.itemId)
      // Fields no longer on the form keep whatever was saved before, instead of being nulled.
      const prev = existing?.items.find(i => String(i.itemId) === row.itemId)
      return {
        salesEnquiryItemId: row.salesEnquiryItemId ?? null,
        itemId: row.itemId,
        uomId: item?.uomId ?? savedUomId(row.itemId) ?? null,
        qty: row.qty,
        rate: row.rate,
        toolCost: prev?.toolCost ?? null,
        gaugeCost: prev?.gaugeCost ?? null,
        sampleCost: prev?.sampleCost ?? null,
        discountPercent: prev?.discountPercent ?? null,
        taxPercent: row.taxPercent ?? null,
        deliveryTime: prev?.deliveryTime ?? null,
        drawingRevNo: prev?.drawingRevNo ?? null,
        itemRemark: row.itemRemark ?? null,
      }
    })

    const input = {
      salesEnquiryId: isEdit ? null : (sourceEnquiryId ?? null),
      partyId: values.partyId,
      partyStateCode: values.partyStateCode ?? null,
      gstin: values.gstin ?? null,
      quotationDate: values.quotationDate.format('YYYY-MM-DD'),
      validUntil: values.validUntil ? values.validUntil.format('YYYY-MM-DD') : null,
      remarks: values.remarks ?? null,
      items: itemRows,
    }

    try {
      if (isEdit) await update({ id: quotationId, input })
      else await create(input)
      message.success(isEdit ? 'Quotation updated' : 'Quotation created')
      handleClose()
    } catch (error) {
      message.error(getErrorMessage(error))
    }
  }

  return (
    <FormDrawer
      loading={loadingRecord}
      title={isEdit ? `Edit ${existing?.quotationNumber ?? 'Quotation'}` : 'New Sales Quotation'}
      open={open}
      width={960}
      onClose={handleClose}
      onSubmit={handleSubmit}
      submitting={creating || updating}
      submitText={isEdit ? 'Save Changes' : 'Save Quotation'}
      hideFooter={isLocked}
    >
      {isLocked ? (
        <Typography.Text>
          This quotation can no longer be edited — it has already been accepted, rejected or
          revised.
        </Typography.Text>
      ) : (
        <>
          {sourceEnquiry && !isEdit && (
            <Alert
              type="info"
              showIcon
              style={{ marginBottom: 16 }}
              message={`Quoting against enquiry ${sourceEnquiry.enquiryNumber}`}
              description="Items were prefilled from the enquiry — set a rate for each line before saving."
            />
          )}

          <Form
            form={form}
            layout="vertical"
            initialValues={{ quotationDate: dayjs(), items: [{ taxPercent: 0, rate: 0 }] }}
          >
            <FormSection title="Quotation Details">
              <Row gutter={24}>
                <Col xs={24} sm={12} md={6}>
                  <Form.Item
                    label="Quotation Date"
                    name="quotationDate"
                    rules={[{ required: true, message: 'Required' }]}
                  >
                    <DatePicker style={{ width: '100%' }} />
                  </Form.Item>
                </Col>
                <Col xs={24} sm={12} md={6}>
                  <Form.Item label="Valid Until" name="validUntil">
                    <DatePicker style={{ width: '100%' }} />
                  </Form.Item>
                </Col>
                <Col xs={24} sm={12} md={12}>
                  <Form.Item
                    label="Customer"
                    name="partyId"
                    rules={[{ required: true, message: 'Required' }]}
                    // The update endpoint doesn't accept party_id, so a change
                    // here would be silently dropped — the customer is fixed
                    // once the quotation exists.
                    extra={isEdit ? 'Customer cannot be changed after creation' : undefined}
                  >
                    <Select
                      placeholder="Select customer"
                      {...customersSelect}
                      options={customerOptions}
                      disabled={isEdit || !!sourceEnquiry}
                      showSearch
                      filterOption={(input, option) =>
                        String(option?.label ?? '')
                          .toLowerCase()
                          .includes(input.toLowerCase())
                      }
                    />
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
                    {fields.map((field, index) => {
                      const row = watchedItems?.[field.name]
                      return (
                        <Card
                          key={field.key}
                          style={{ marginBottom: 12 }}
                          title={`Item ${index + 1}`}
                          extra={
                            <Button
                              type="text"
                              danger
                              icon={<DeleteOutlined />}
                              onClick={() => remove(field.name)}
                              size="small"
                            >
                              Remove
                            </Button>
                          }
                        >
                          <Form.Item name={[field.name, 'salesEnquiryItemId']} hidden>
                            <Input />
                          </Form.Item>
                          <Row gutter={16}>
                            <Col xs={24} sm={12}>
                              <Form.Item
                                label="Item"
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
                            </Col>
                            <Col xs={24} sm={12}>
                              <Form.Item
                                label="Quantity"
                                name={[field.name, 'qty']}
                                rules={[{ required: true, message: 'Required' }]}
                              >
                                <InputNumber min={0.0001} style={{ width: '100%' }} />
                              </Form.Item>
                            </Col>
                            <Col xs={24} sm={12}>
                              <Form.Item
                                label="Rate"
                                name={[field.name, 'rate']}
                                rules={[{ required: true, message: 'Required' }]}
                              >
                                <InputNumber min={0} style={{ width: '100%' }} />
                              </Form.Item>
                            </Col>
                            <Col xs={24} sm={12}>
                              <Form.Item label="Tax %" name={[field.name, 'taxPercent']}>
                                <InputNumber min={0} style={{ width: '100%' }} />
                              </Form.Item>
                            </Col>
                            <Col xs={24} sm={12}>
                              <Form.Item label="Amount">
                                <div
                                  style={{
                                    padding: '4px 11px',
                                    lineHeight: '32px',
                                    fontWeight: 600,
                                    background: '#fafafa',
                                    border: '1px solid #f0f0f0',
                                    borderRadius: 6,
                                  }}
                                >
                                  {money(lineAmount(row))}
                                </div>
                              </Form.Item>
                            </Col>
                            <Col xs={24} sm={12}>
                              <Form.Item label="Remark" name={[field.name, 'itemRemark']}>
                                <Input placeholder="Item remark (optional)" />
                              </Form.Item>
                            </Col>
                          </Row>
                        </Card>
                      )
                    })}
                    <Form.ErrorList errors={errors} />
                    <Button
                      type="dashed"
                      block
                      icon={<PlusOutlined />}
                      onClick={() => add({ taxPercent: 0, rate: 0 })}
                      style={{ marginBottom: 16 }}
                    >
                      Add Item
                    </Button>
                  </>
                )}
              </Form.List>

              <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: 16 }}>
                <div style={{ width: 280, fontSize: 14 }}>
                  <div style={SUMMARY_LINE}>
                    <span>Subtotal</span>
                    <span>{money(totals.amount)}</span>
                  </div>
                  <div style={SUMMARY_LINE}>
                    <span>Tax</span>
                    <span>{money(totals.tax)}</span>
                  </div>
                  <div
                    style={{
                      ...SUMMARY_LINE,
                      borderTop: '1px solid #f0f0f0',
                      fontWeight: 600,
                      fontSize: 16,
                    }}
                  >
                    <span>Grand Total</span>
                    <span>₹ {money(totals.amount + totals.tax)}</span>
                  </div>
                </div>
              </div>
            </FormSection>
          </Form>
        </>
      )}
    </FormDrawer>
  )
}

export const SalesQuotationFormDrawer = deferMount(SalesQuotationFormDrawerInner)
