import { DeleteOutlined } from '@ant-design/icons'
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
import dayjs from 'dayjs'
import type { FC } from 'react'
import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { usePagePermission } from '@/hooks/usePagePermission'
import { FormSection } from '@/components/ui/FormSection'
import { PageHeader } from '@/components/ui/PageHeader'
import { useLocations } from '@/modules/inventory/hooks/useLocations'
import type { LocationOption } from '@/modules/inventory/hooks/useLocations'
import { useMaterialGradeList } from '@/modules/masters/hooks/useMaterialGrades'
import { useSuppliers } from '@/modules/masters/hooks/useSuppliers'
import type { MaterialGrade } from '@/types/masters'
import type { GrnItemInput } from '../hooks/usePurchaseGrns'
import { useCreateGrn } from '../hooks/usePurchaseGrns'
import { usePendingPoOptions, usePurchaseOrder } from '../hooks/usePurchaseOrders'
import { getErrorMessage } from '@/api/client'
import { usePagedLookup } from '@/hooks/usePagedLookup'
import type { LookupSelectProps } from '@/hooks/usePagedLookup'
import type { ItemTracking } from '@/types/procurement'

interface GrnRowValues {
  poItemId: string
  itemId: string
  receivedQty: number
  locationId: string
  gradeId?: string
  rate?: number
  commercialUnit?: string
  commercialQty?: number
  batchNo?: string
  heatNo?: string
  serialNumbers?: string[]
  remarks?: string
}

interface PoItemInfo extends ItemTracking {
  itemName?: string
  uomName?: string
  orderedQty: number
}

export const PurchaseGrnForm: FC = () => {
  const navigate = useNavigate()
  const { canWrite: canSave } = usePagePermission()
  const { message } = App.useApp()
  const [form] = Form.useForm()

  const { data: suppliers, select: suppliersSelect } = usePagedLookup(useSuppliers)
  const { data: locations, select: locationsSelect } = usePagedLookup(useLocations)
  const { data: grades } = useMaterialGradeList()
  const { mutateAsync: createGrn, isPending: creating } = useCreateGrn()

  const [selectedPoId, setSelectedPoId] = useState<string | undefined>(undefined)
  const [selectedPoItemIds, setSelectedPoItemIds] = useState<string[]>([])
  const [poItemInfo, setPoItemInfo] = useState<Record<string, PoItemInfo>>({})

  const { data: selectedPo } = usePurchaseOrder(selectedPoId)

  const supplierId = Form.useWatch('supplierId', form) as string | undefined

  const supplierOptions = (suppliers ?? []).map(s => ({ label: s.name, value: s.id }))

  // Only POs with something still to receive, narrowed to the supplier and
  // searched on ERP-BE (pending_only + supplier_id on the PO-line listing).
  const {
    options: poOptions,
    select: poSelect,
    filterOption: poFilterOption,
  } = usePendingPoOptions(supplierId)

  const poItemOptions = (selectedPo?.items ?? []).map(item => ({
    label: `${item.itemName ?? item.itemId} — Ordered: ${item.orderedQty} ${item.uomName ?? ''}`,
    value: item.id,
  }))

  const handleFinish = async (values: {
    supplierId: string
    grnDate: dayjs.Dayjs
    supplierDocNo?: string
    supplierDocDate?: dayjs.Dayjs
    remarks?: string
    items: GrnRowValues[]
  }) => {
    const itemRows: GrnItemInput[] = values.items.map(row => ({
      poItemId: row.poItemId,
      itemId: row.itemId,
      gradeId: row.gradeId ?? null,
      receivedQty: row.receivedQty,
      commercialUnit: row.commercialUnit ?? null,
      commercialQty: row.commercialQty ?? null,
      rate: row.rate ?? null,
      batchNo: row.batchNo ?? null,
      heatNo: row.heatNo ?? null,
      serialNumbers: row.serialNumbers ?? null,
      locationId: row.locationId,
      remarks: row.remarks,
    }))

    try {
      await createGrn({
        supplierId: values.supplierId,
        supplierDocNo: values.supplierDocNo ?? null,
        supplierDocDate: values.supplierDocDate
          ? values.supplierDocDate.format('YYYY-MM-DD')
          : null,
        grnDate: values.grnDate.format('YYYY-MM-DD'),
        remarks: values.remarks,
        items: itemRows,
      })
      message.success('GRN created successfully')
      navigate('/purchase/grn')
    } catch (error) {
      message.error(getErrorMessage(error))
    }
  }

  return (
    <div>
      <PageHeader
        title="New GRN"
        breadcrumbs={[
          { label: 'Purchase', href: '/purchase' },
          { label: 'GRN', href: '/purchase/grn' },
          { label: 'New' },
        ]}
        actions={
          <Space>
            <Button onClick={() => navigate('/purchase/grn')}>Cancel</Button>
            {canSave && (
              <Button type="primary" loading={creating} onClick={() => form.submit()}>
                Save GRN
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
          initialValues={{ grnDate: dayjs(), items: [] }}
        >
          <FormSection title="GRN Details">
            <Row gutter={24}>
              <Col xs={24} sm={12} md={8}>
                <Form.Item
                  label="Supplier"
                  name="supplierId"
                  rules={[{ required: true, message: 'Supplier is required' }]}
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
                    onChange={() => {
                      setSelectedPoId(undefined)
                      setSelectedPoItemIds([])
                    }}
                  />
                </Form.Item>
              </Col>
              <Col xs={24} sm={12} md={8}>
                <Form.Item
                  label="GRN Date"
                  name="grnDate"
                  rules={[{ required: true, message: 'GRN date is required' }]}
                >
                  <DatePicker style={{ width: '100%' }} />
                </Form.Item>
              </Col>
              <Col xs={24} sm={12} md={8}>
                <Form.Item label="Supplier Doc No" name="supplierDocNo">
                  <Input placeholder="Supplier challan no." />
                </Form.Item>
              </Col>
              <Col xs={24} sm={12} md={8}>
                <Form.Item label="Supplier Doc Date" name="supplierDocDate">
                  <DatePicker style={{ width: '100%' }} />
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
                    if (!v || v.length === 0) throw new Error('Add at least one item from a PO')
                  },
                },
              ]}
            >
              {(fields, { add, remove }, { errors }) => {
                const existingPoItemIds = new Set(
                  fields.map(f => form.getFieldValue(['items', f.name, 'poItemId'])),
                )

                const handleAddItems = () => {
                  selectedPoItemIds.forEach(poItemId => {
                    if (existingPoItemIds.has(poItemId)) return
                    const poItem = selectedPo?.items.find(i => i.id === poItemId)
                    if (!poItem) return
                    setPoItemInfo(prev => ({
                      ...prev,
                      [poItemId]: {
                        itemName: poItem.itemName,
                        uomName: poItem.uomName,
                        batchTracking: poItem.batchTracking,
                        heatTracking: poItem.heatTracking,
                        serialTracking: poItem.serialTracking,
                        orderedQty: poItem.orderedQty,
                      },
                    }))
                    add({
                      poItemId,
                      itemId: poItem.itemId,
                      receivedQty: poItem.orderedQty,
                      rate: poItem.rate,
                    })
                  })
                  setSelectedPoItemIds([])
                }

                return (
                  <>
                    <Card size="small" style={{ marginBottom: 16, background: '#fafafa' }}>
                      <div className="erp-form-grid is-toolbar">
                        <div>
                          <Typography.Text type="secondary">Purchase Order</Typography.Text>
                          <Select
                            placeholder="Select PO to receive against"
                            value={selectedPoId}
                            onChange={v => {
                              setSelectedPoId(v)
                              setSelectedPoItemIds([])
                            }}
                            {...poSelect}
                            options={poOptions}
                            showSearch
                            allowClear
                            filterOption={poFilterOption}
                            style={{ width: '100%' }}
                          />
                        </div>
                        <div>
                          <Typography.Text type="secondary">PO Items</Typography.Text>
                          <Select
                            mode="multiple"
                            placeholder="Select items to receive"
                            value={selectedPoItemIds}
                            onChange={setSelectedPoItemIds}
                            options={poItemOptions}
                            disabled={!selectedPoId}
                            style={{ width: '100%' }}
                          />
                        </div>
                        <Button
                          type="dashed"
                          disabled={selectedPoItemIds.length === 0}
                          onClick={handleAddItems}
                        >
                          Add Selected Items
                        </Button>
                      </div>
                    </Card>

                    {fields.map(field => (
                      <GrnItemRow
                        key={field.key}
                        field={field}
                        form={form}
                        locations={locations}
                        locationsSelect={locationsSelect}
                        grades={grades}
                        poItemInfo={poItemInfo}
                        onRemove={() => remove(field.name)}
                      />
                    ))}
                    <Form.ErrorList errors={errors} />
                  </>
                )
              }}
            </Form.List>
          </FormSection>
        </Form>
      </Card>
    </div>
  )
}

interface GrnItemRowProps {
  field: FormListFieldData
  form: FormInstance
  locations: LocationOption[]
  /** Search, "Load more" and pick memory for the dropdown fed by locations. */
  locationsSelect?: LookupSelectProps
  grades: MaterialGrade[]
  poItemInfo: Record<string, PoItemInfo>
  onRemove: () => void
}

const GrnItemRow: FC<GrnItemRowProps> = ({
  field,
  form,
  locations,
  locationsSelect,
  grades,
  poItemInfo,
  onRemove,
}) => {
  const poItemId = Form.useWatch(['items', field.name, 'poItemId'], form) as string | undefined
  const receivedQty = Form.useWatch(['items', field.name, 'receivedQty'], form) as
    number | undefined

  const info = poItemId ? poItemInfo[poItemId] : undefined
  // PO detail nests the full item, tracking flags included.
  const tracking = info
  const locationOptions = locations.map(l => ({ label: `${l.code} — ${l.name}`, value: l.id }))
  const gradeOptions = grades.map(g => ({ label: g.materialGrade, value: g.id }))

  return (
    <Card size="small" style={{ marginBottom: 12 }}>
      <div style={{ overflowX: 'auto', maxWidth: '100%', WebkitOverflowScrolling: 'touch' }}>
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: '2fr 1fr 1fr 1fr 1fr 1fr 32px',
            gap: '0 8px',
            alignItems: 'start',
            minWidth: 700,
          }}
        >
          <Form.Item name={[field.name, 'poItemId']} hidden>
            <Input />
          </Form.Item>
          <Form.Item name={[field.name, 'itemId']} hidden>
            <Input />
          </Form.Item>
          <div style={{ paddingTop: 6 }}>
            <Typography.Text strong>{info?.itemName}</Typography.Text>
            <br />
            <Typography.Text type="secondary" style={{ fontSize: 12 }}>
              Ordered: {info?.orderedQty ?? '—'} {info?.uomName ?? ''}
            </Typography.Text>
          </div>
          <Form.Item
            name={[field.name, 'receivedQty']}
            label="Received Qty"
            rules={[
              { required: true, message: 'Required' },
              { type: 'number', min: 0.001, message: 'Must be > 0' },
              ...(tracking?.serialTracking
                ? [
                    {
                      validator: async (_: unknown, v: number) => {
                        if (!Number.isInteger(v)) {
                          throw new Error('Must be a whole number for serial-tracked items')
                        }
                      },
                    },
                  ]
                : []),
            ]}
          >
            <InputNumber min={0.001} style={{ width: '100%' }} />
          </Form.Item>
          <Form.Item
            name={[field.name, 'locationId']}
            label="Location"
            rules={[{ required: true, message: 'Required' }]}
          >
            <Select
              placeholder="Location"
              {...locationsSelect}
              options={locationOptions}
              showSearch
              filterOption={(input, option) =>
                String(option?.label ?? '')
                  .toLowerCase()
                  .includes(input.toLowerCase())
              }
            />
          </Form.Item>
          <Form.Item name={[field.name, 'gradeId']} label="Grade">
            <Select placeholder="Grade" options={gradeOptions} allowClear showSearch />
          </Form.Item>
          <Form.Item name={[field.name, 'rate']} label="Rate">
            <InputNumber min={0} style={{ width: '100%' }} />
          </Form.Item>
          <Form.Item name={[field.name, 'remarks']} label="Remarks">
            <Input placeholder="Remarks" />
          </Form.Item>
          <Button
            type="text"
            danger
            icon={<DeleteOutlined />}
            onClick={onRemove}
            style={{ marginTop: 30 }}
          />
        </div>
      </div>

      {/* Each field is offered only when the item master tracks it, because
          ERP-BE ignores the rest: GrnService stores 'GENERAL'/'NA' for an
          untracked item whatever was sent, so an input there would record a
          batch the user can never trace. Tracked fields are required for the
          same reason in reverse — GrnService throws if one is missing, and
          catching it here beats a 422 after the whole form is filled in. */}
      {(tracking?.batchTracking || tracking?.heatTracking || tracking?.serialTracking) && (
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: '1fr 1fr 2fr',
            gap: '0 8px',
            borderTop: '1px dashed #d9d9d9',
            paddingTop: 8,
          }}
        >
          {tracking?.batchTracking && (
            <Form.Item
              name={[field.name, 'batchNo']}
              label="Batch No"
              rules={[{ required: true, message: 'Required' }]}
            >
              <Input placeholder="Batch no." />
            </Form.Item>
          )}
          {tracking?.heatTracking && (
            <Form.Item
              name={[field.name, 'heatNo']}
              label="Heat No"
              rules={[{ required: true, message: 'Required' }]}
            >
              <Input placeholder="Heat no." />
            </Form.Item>
          )}
          {tracking?.serialTracking && (
            <Form.Item
              name={[field.name, 'serialNumbers']}
              label="Serial Numbers"
              rules={[
                {
                  validator: async (_, v: string[] | undefined) => {
                    const count = v?.length ?? 0
                    if (count !== (receivedQty ?? 0)) {
                      throw new Error(`Enter exactly ${receivedQty ?? 0} serial number(s)`)
                    }
                  },
                },
              ]}
            >
              <Select
                mode="tags"
                open={false}
                tokenSeparators={[',', ' ']}
                placeholder="Type or paste serial numbers"
              />
            </Form.Item>
          )}
        </div>
      )}
    </Card>
  )
}
