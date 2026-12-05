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
  Typography,
} from 'antd'
import type { FormInstance, FormListFieldData } from 'antd'
import { usePagePermission } from '@/hooks/usePagePermission'
import dayjs from 'dayjs'
import type { FC } from 'react'
import { useEffect } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { FormSection } from '@/components/ui/FormSection'
import { PageHeader } from '@/components/ui/PageHeader'
import { useDepartments } from '@/modules/hr/hooks/useDepartments'
import type { Priority } from '@/types/procurement'
import { PRIORITY_OPTIONS } from '../constants'
import type { ProcurementItemOption } from '../hooks/useProcurementItems'
import { useProcurementItems } from '../hooks/useProcurementItems'
import {
  useCreatePurchaseRequisition,
  usePurchaseRequisition,
  useUpdatePurchaseRequisition,
} from '../hooks/usePurchaseRequisitions'
import type { PurchaseRequisitionItemInput } from '../hooks/usePurchaseRequisitions'
import { getErrorMessage } from '@/api/client'
import { savedItemLabels, savedLabels, usePagedLookup } from '@/hooks/usePagedLookup'
import type { LookupSelectProps } from '@/hooks/usePagedLookup'

interface ItemRowValues {
  itemId: string
  itemDescription?: string
  requiredQty: number
  requiredDate?: dayjs.Dayjs
  remarks?: string
}

export const PurchaseRequisitionForm: FC = () => {
  const { id } = useParams()
  const navigate = useNavigate()
  const { message } = App.useApp()
  const [form] = Form.useForm()
  const isEdit = !!id
  // Creating needs `write` on this module, saving an existing record `modify`.
  const { canWrite, canModify } = usePagePermission()
  const canSave = isEdit ? canModify : canWrite

  const { data: requisition } = usePurchaseRequisition(id)
  const { data: departments, select: departmentsSelect } = usePagedLookup(useDepartments, {
    saved: savedLabels([[requisition?.departmentId, requisition?.departmentName]]),
  })
  const { data: items, select: itemsSelect } = useProcurementItems(
    false,
    true,
    undefined,
    savedItemLabels(requisition?.items),
  )
  const { mutateAsync: createRequisition, isPending: creating } = useCreatePurchaseRequisition()
  const { mutateAsync: updateRequisition, isPending: updating } = useUpdatePurchaseRequisition()

  const itemOptions = items.map(i => ({ label: `${i.code} — ${i.name}`, value: i.id }))
  const departmentOptions = (departments ?? []).map(d => ({ label: d.name, value: d.id }))

  useEffect(() => {
    if (isEdit && requisition) {
      form.setFieldsValue({
        requisitionDate: dayjs(requisition.requisitionDate),
        departmentId: requisition.departmentId ?? undefined,
        priority: requisition.priority,
        remarks: requisition.remarks,
        items: requisition.items.map(item => ({
          itemId: item.itemId,
          itemDescription: item.itemDescription,
          requiredQty: item.requiredQty,
          requiredDate: item.requiredDate ? dayjs(item.requiredDate) : undefined,
          remarks: item.remarks,
        })),
      })
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isEdit, requisition?.id, form])

  if (isEdit && requisition && requisition.status !== 'PENDING_APPROVAL') {
    return (
      <div>
        <PageHeader
          title="Edit Purchase Requisition"
          breadcrumbs={[
            { label: 'Purchase', href: '/purchase' },
            { label: 'Requisitions', href: '/purchase/requisitions' },
          ]}
        />
        <Card>
          <Typography.Text>
            Only requisitions pending approval can be edited. This requisition is{' '}
            {requisition.status}.
          </Typography.Text>
        </Card>
      </div>
    )
  }

  // A line kept from the saved record keeps the uom it was saved with: its
  // item can sit past what the item picker has loaded, leaving no uom to
  // read from the list — and ERP-BE requires one on every line.
  const savedUomId = (itemId: string) =>
    [...(requisition?.items ?? [])].find(saved => String(saved.itemId) === String(itemId))?.uomId

  const handleFinish = async (values: {
    requisitionDate: dayjs.Dayjs
    departmentId?: string
    priority: Priority
    remarks?: string
    items: ItemRowValues[]
  }) => {
    const itemRows: PurchaseRequisitionItemInput[] = values.items.map(row => {
      const item = items.find(i => i.id === row.itemId)
      return {
        itemId: row.itemId,
        itemCode: item?.code,
        itemName: item?.name,
        itemDescription: row.itemDescription,
        requiredQty: row.requiredQty,
        uomId: item?.uomId ?? savedUomId(row.itemId) ?? null,
        uomName: item?.uomName,
        requiredDate: row.requiredDate ? row.requiredDate.format('YYYY-MM-DD') : null,
        remarks: row.remarks,
      }
    })

    const payload = {
      requisitionDate: values.requisitionDate.format('YYYY-MM-DD'),
      departmentId: values.departmentId ?? null,
      departmentName: departmentOptions.find(d => d.value === values.departmentId)?.label,
      priority: values.priority,
      remarks: values.remarks,
      items: itemRows,
    }

    try {
      if (isEdit && requisition) {
        await updateRequisition({ id: requisition.id, payload, updatedAt: requisition.updatedAt })
      } else {
        await createRequisition(payload)
      }
      message.success(`Requisition ${isEdit ? 'updated' : 'created'} successfully`)
      navigate('/purchase/requisitions')
    } catch (error) {
      message.error(getErrorMessage(error))
    }
  }

  return (
    <div>
      <PageHeader
        title={isEdit ? 'Edit Purchase Requisition' : 'New Purchase Requisition'}
        breadcrumbs={[
          { label: 'Purchase', href: '/purchase' },
          { label: 'Requisitions', href: '/purchase/requisitions' },
          { label: isEdit ? 'Edit' : 'New' },
        ]}
        actions={
          <Space>
            <Button onClick={() => navigate('/purchase/requisitions')}>Cancel</Button>
            {canSave && (
              <Button type="primary" loading={creating || updating} onClick={() => form.submit()}>
                {isEdit ? 'Update' : 'Save'} Requisition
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
          initialValues={{ requisitionDate: dayjs(), priority: 'NORMAL', items: [{}] }}
        >
          <FormSection title="Requisition Details">
            <Row gutter={24}>
              <Col xs={24} sm={12} md={8}>
                <Form.Item
                  label="Requisition Date"
                  name="requisitionDate"
                  rules={[{ required: true, message: 'Date is required' }]}
                >
                  <DatePicker style={{ width: '100%' }} />
                </Form.Item>
              </Col>
              <Col xs={24} sm={12} md={8}>
                <Form.Item label="Department" name="departmentId">
                  <Select
                    placeholder="Select department"
                    {...departmentsSelect}
                    options={departmentOptions}
                    allowClear
                    showSearch
                    filterOption={(input, option) =>
                      String(option?.label ?? '')
                        .toLowerCase()
                        .includes(input.toLowerCase())
                    }
                  />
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
                    <div style={{ minWidth: 700 }}>
                      {fields.map(field => (
                        <RequisitionItemRow
                          key={field.key}
                          field={field}
                          form={form}
                          itemOptions={itemOptions}
                          itemsSelect={itemsSelect}
                          items={items}
                          onRemove={() => remove(field.name)}
                        />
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
        </Form>
      </Card>
    </div>
  )
}

interface RequisitionItemRowProps {
  field: FormListFieldData
  form: FormInstance
  itemOptions: { label: string; value: string }[]
  itemsSelect?: LookupSelectProps
  items: ProcurementItemOption[]
  onRemove: () => void
}

const RequisitionItemRow: FC<RequisitionItemRowProps> = ({
  field,
  form,
  itemOptions,
  itemsSelect,
  items,
  onRemove,
}) => {
  const selectedItemId = Form.useWatch(['items', field.name, 'itemId'], form) as string | undefined
  const selectedItem = items.find(i => i.id === selectedItemId)

  return (
    <div
      style={{
        display: 'grid',
        gridTemplateColumns: '2fr 1fr 100px 130px 1fr 32px',
        gap: '0 8px',
        alignItems: 'start',
      }}
    >
      <Form.Item name={[field.name, 'itemId']} rules={[{ required: true, message: 'Required' }]}>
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
          placeholder={selectedItem?.uomName || 'Qty'}
          min={0.0001}
          style={{ width: '100%' }}
        />
      </Form.Item>
      <Form.Item name={[field.name, 'requiredDate']}>
        <DatePicker placeholder="Required by" style={{ width: '100%' }} />
      </Form.Item>
      <Form.Item name={[field.name, 'remarks']}>
        <Input placeholder="Remarks" />
      </Form.Item>
      <Button type="text" danger icon={<DeleteOutlined />} onClick={onRemove} />
    </div>
  )
}
