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
  Radio,
  Row,
  Select,
  Space,
} from 'antd'
import dayjs from 'dayjs'
import type { FC } from 'react'
import { useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { usePagePermission } from '@/hooks/usePagePermission'
import { DataTable } from '@/components/ui/DataTable'
import { FormSection } from '@/components/ui/FormSection'
import { PageHeader } from '@/components/ui/PageHeader'
import { useSuppliers } from '@/modules/masters/hooks/useSuppliers'
import type { Priority } from '@/types/procurement'
import { PRIORITY_OPTIONS } from '../constants'
import { useProcurementItems } from '../hooks/useProcurementItems'
import {
  useCreatePurchaseEnquiryFromRequisitions,
  useCreatePurchaseEnquiryManual,
} from '../hooks/usePurchaseEnquiries'
import type {
  PurchaseEnquiryItemInput,
  PurchaseEnquirySupplierInput,
} from '../hooks/usePurchaseEnquiries'
import {
  useApprovedRequisitionLookup,
  usePurchaseRequisitionsByIds,
} from '../hooks/usePurchaseRequisitions'
import { getErrorMessage } from '@/api/client'
import { formatDateTime } from '@/utils/date'
import { usePagedLookup } from '@/hooks/usePagedLookup'

type Mode = 'manual' | 'fromRequisitions'

interface ManualItemRowValues {
  itemId: string
  itemDescription?: string
  requiredQty: number
  requiredDate?: dayjs.Dayjs
  preferredDeliveryDate?: dayjs.Dayjs
  remarks?: string
}

export const PurchaseEnquiryForm: FC = () => {
  const navigate = useNavigate()
  const { canWrite: canSave } = usePagePermission()
  const [searchParams] = useSearchParams()
  const fromPr = searchParams.get('fromPr')
  const { message } = App.useApp()
  const [form] = Form.useForm()
  const [mode, setMode] = useState<Mode>(fromPr ? 'fromRequisitions' : 'manual')

  const { data: suppliers, select: suppliersSelect } = usePagedLookup(useSuppliers)
  // Only the manual item grid needs the item picker; an enquiry built from
  // requisitions takes its items and units from the requisitions.
  const { data: items, select: itemsSelect } = useProcurementItems(false, mode === 'manual')
  // Approved requisitions only, searched (by number) and paged on ERP-BE.
  const {
    data: requisitions,
    select: requisitionsSelect,
    isLoading: requisitionsLoading,
  } = usePagedLookup(useApprovedRequisitionLookup, { enabled: mode === 'fromRequisitions' })
  const selectedReqIds = Form.useWatch('requisitionIds', form) as string[] | undefined
  const { mutateAsync: createManual, isPending: creatingManual } = useCreatePurchaseEnquiryManual()
  const { mutateAsync: createFromRequisitions, isPending: creatingFromPr } =
    useCreatePurchaseEnquiryFromRequisitions()

  const supplierOptions = suppliers.map(s => ({ label: `${s.code} — ${s.name}`, value: s.id }))
  const itemOptions = items.map(i => ({ label: `${i.code} — ${i.name}`, value: i.id }))
  // The list endpoint doesn't return items, so pending qty is only known per selected PR.
  const requisitionOptions = requisitions
    .filter(pr => pr.status === 'APPROVED')
    .map(pr => ({ label: pr.requisitionNumber, value: pr.id }))
  // The requisition list already carries each PR's items, so a selected PR is
  // read from it rather than re-fetched. The list is only the newest 100,
  // though, so a PR seeded from an older requisition's page is fetched on its
  // own — only once the list has loaded, so the normal case costs nothing.
  const listedPrs = requisitions.filter(pr => (selectedReqIds ?? []).includes(pr.id))
  const unlistedIds = requisitionsLoading
    ? []
    : (selectedReqIds ?? []).filter(id => !requisitions.some(pr => pr.id === id))
  const fetchedPrs = usePurchaseRequisitionsByIds(unlistedIds)
  const selectedPrs = [...listedPrs, ...fetchedPrs]
  const previewItems = selectedPrs.flatMap(pr =>
    pr.items
      .filter(item => item.pendingQty > 0)
      .map(item => ({ ...item, prNumber: pr.requisitionNumber })),
  )

  const buildSuppliers = (supplierIds: string[]): PurchaseEnquirySupplierInput[] =>
    supplierIds.map(id => {
      const supplier = suppliers.find(s => s.id === id)
      return { supplierId: id, supplierCode: supplier?.code, supplierName: supplier?.name }
    })

  const handleFinish = async (values: {
    enquiryDate: dayjs.Dayjs
    enquiryDueDate?: dayjs.Dayjs
    priority: Priority
    remarks?: string
    supplierIds: string[]
    items?: ManualItemRowValues[]
    requisitionIds?: string[]
  }) => {
    try {
      if (mode === 'manual') {
        const itemRows: PurchaseEnquiryItemInput[] = (values.items ?? []).map(row => {
          const item = items.find(i => i.id === row.itemId)
          return {
            itemId: row.itemId,
            itemCode: item?.code,
            itemName: item?.name,
            itemDescription: row.itemDescription,
            requiredQty: row.requiredQty,
            uomId: item?.uomId ?? null,
            uomName: item?.uomName,
            requiredDate: row.requiredDate ? row.requiredDate.format('YYYY-MM-DD') : null,
            preferredDeliveryDate: row.preferredDeliveryDate
              ? row.preferredDeliveryDate.format('YYYY-MM-DD')
              : null,
            remarks: row.remarks,
          }
        })
        await createManual({
          enquiryDate: values.enquiryDate.format('YYYY-MM-DD'),
          enquiryDueDate: values.enquiryDueDate ? values.enquiryDueDate.format('YYYY-MM-DD') : null,
          priority: values.priority,
          remarks: values.remarks,
          items: itemRows,
          suppliers: buildSuppliers(values.supplierIds),
        })
      } else {
        await createFromRequisitions({
          requisitionIds: values.requisitionIds ?? [],
          enquiryDate: values.enquiryDate.format('YYYY-MM-DD'),
          enquiryDueDate: values.enquiryDueDate ? values.enquiryDueDate.format('YYYY-MM-DD') : null,
          priority: values.priority,
          remarks: values.remarks,
          suppliers: buildSuppliers(values.supplierIds),
        })
      }
      message.success('Purchase enquiry created successfully')
      navigate('/purchase/enquiries')
    } catch (error) {
      message.error(getErrorMessage(error))
    }
  }

  return (
    <div>
      <PageHeader
        title="New Purchase Enquiry"
        breadcrumbs={[
          { label: 'Purchase', href: '/purchase' },
          { label: 'Enquiries', href: '/purchase/enquiries' },
          { label: 'New' },
        ]}
        actions={
          <Space>
            <Button onClick={() => navigate('/purchase/enquiries')}>Cancel</Button>
            {canSave && (
              <Button
                type="primary"
                loading={creatingManual || creatingFromPr}
                onClick={() => form.submit()}
              >
                Save Enquiry
              </Button>
            )}
          </Space>
        }
      />

      <Card>
        <Form
          form={form}
          layout="vertical"
          onFinish={handleFinish}
          initialValues={{
            priority: 'NORMAL',
            items: [{}],
            requisitionIds: fromPr ? [fromPr] : [],
          }}
        >
          <FormSection title="Enquiry Details">
            <Form.Item label="Source">
              <Radio.Group value={mode} onChange={e => setMode(e.target.value as Mode)}>
                <Radio.Button value="manual">Manual Entry</Radio.Button>
                <Radio.Button value="fromRequisitions">From Purchase Requisitions</Radio.Button>
              </Radio.Group>
            </Form.Item>

            <Row gutter={24}>
              <Col xs={24} sm={12} md={8}>
                <Form.Item
                  label="Enquiry Date"
                  name="enquiryDate"
                  rules={[{ required: true, message: 'Date is required' }]}
                  initialValue={dayjs()}
                >
                  <DatePicker style={{ width: '100%' }} />
                </Form.Item>
              </Col>
              <Col xs={24} sm={12} md={8}>
                <Form.Item label="Due Date" name="enquiryDueDate">
                  <DatePicker style={{ width: '100%' }} />
                </Form.Item>
              </Col>
              <Col xs={24} sm={12} md={8}>
                <Form.Item label="Priority" name="priority">
                  <Select options={PRIORITY_OPTIONS} />
                </Form.Item>
              </Col>
            </Row>
            <Form.Item label="Remarks" name="remarks">
              <Input.TextArea rows={2} />
            </Form.Item>

            <Form.Item
              label="Suppliers"
              name="supplierIds"
              rules={[{ required: true, message: 'Add at least one supplier' }]}
            >
              <Select
                mode="multiple"
                placeholder="Select suppliers"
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

            {mode === 'fromRequisitions' && (
              <>
                <Form.Item
                  label="Purchase Requisitions"
                  name="requisitionIds"
                  rules={[{ required: true, message: 'Select at least one requisition' }]}
                >
                  <Select
                    mode="multiple"
                    placeholder="Select approved requisitions with pending items"
                    {...requisitionsSelect}
                    options={requisitionOptions}
                    showSearch
                    optionFilterProp="label"
                  />
                </Form.Item>

                {selectedReqIds?.length ? (
                  <Form.Item label="Items">
                    <DataTable
                      columns={[
                        { title: 'P.R. No', dataIndex: 'prNumber', key: 'prNumber' },
                        { title: 'Item Code', dataIndex: 'itemCode', key: 'itemCode' },
                        { title: 'Item Name', dataIndex: 'itemName', key: 'itemName' },
                        { title: 'Pending Qty', dataIndex: 'pendingQty', key: 'pendingQty' },
                        { title: 'UOM', dataIndex: 'uomName', key: 'uomName' },
                        {
                          title: 'Required Date',
                          dataIndex: 'requiredDate',
                          key: 'requiredDate',
                          render: formatDateTime,
                        },
                      ]}
                      dataSource={previewItems}
                      rowKey="id"
                      pagination={false}
                      size="small"
                    />
                  </Form.Item>
                ) : null}
              </>
            )}
          </FormSection>

          {mode !== 'fromRequisitions' && (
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
                        {fields.map(field => (
                          <div
                            key={field.key}
                            style={{
                              display: 'grid',
                              gridTemplateColumns: '2fr 1fr 100px 130px 130px 1fr 32px',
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
                            <Form.Item name={[field.name, 'itemDescription']}>
                              <Input placeholder="Description" />
                            </Form.Item>
                            <Form.Item
                              name={[field.name, 'requiredQty']}
                              rules={[{ required: true, message: 'Required' }]}
                            >
                              <InputNumber
                                placeholder="Qty"
                                min={0.0001}
                                style={{ width: '100%' }}
                              />
                            </Form.Item>
                            <Form.Item name={[field.name, 'requiredDate']}>
                              <DatePicker placeholder="Required by" style={{ width: '100%' }} />
                            </Form.Item>
                            <Form.Item name={[field.name, 'preferredDeliveryDate']}>
                              <DatePicker
                                placeholder="Preferred delivery"
                                style={{ width: '100%' }}
                              />
                            </Form.Item>
                            <Form.Item name={[field.name, 'remarks']}>
                              <Input placeholder="Remarks" />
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
                      onClick={() => add()}
                      style={{ width: '100%', marginTop: 8 }}
                    >
                      Add Item
                    </Button>
                  </>
                )}
              </Form.List>
            </FormSection>
          )}
        </Form>
      </Card>
    </div>
  )
}
