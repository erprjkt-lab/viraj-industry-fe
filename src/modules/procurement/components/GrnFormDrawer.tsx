import { DeleteOutlined } from '@ant-design/icons'
import { Button, App, Card, DatePicker, Form, Input, InputNumber, Select, Typography } from 'antd'
import type { FormInstance, FormListFieldData } from 'antd'
import dayjs from 'dayjs'
import type { FC } from 'react'
import { useEffect, useState } from 'react'
import { getErrorMessage } from '@/api/client'
import { FormDrawer } from '@/components/ui/FormDrawer'
import { FormSection } from '@/components/ui/FormSection'
import { DataTable } from '@/components/ui/DataTable'
import { useLocations } from '@/modules/inventory/hooks/useLocations'
import type { LocationOption } from '@/modules/inventory/hooks/useLocations'
import { useMaterialGradeList } from '@/modules/masters/hooks/useMaterialGrades'
import { useSuppliers } from '@/modules/masters/hooks/useSuppliers'
import type { MaterialGrade } from '@/types/masters'
import type { GrnItem, ItemTracking } from '@/types/procurement'
import { GRN_STATUS_BADGE, GRN_STATUS_LABELS } from '../constants'
import type { ProcurementItemOption } from '../hooks/useProcurementItems'
import { ITEM_LOOKUP_PAGE_SIZE, useProcurementItems } from '../hooks/useProcurementItems'
import type { GrnItemInput } from '../hooks/usePurchaseGrns'
import { useCreateGrn, useGrn, useUpdateGrn } from '../hooks/usePurchaseGrns'
import { usePendingPoOptions, usePurchaseOrderItems } from '../hooks/usePurchaseOrders'
import { deferMount } from '@/components/ui/deferMount'
import { savedLabels, usePagedLookup } from '@/hooks/usePagedLookup'
import type { LookupSelectProps } from '@/hooks/usePagedLookup'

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
  pendingQty: number
}

interface GrnHeaderValues {
  supplierId: string
  grnDate: dayjs.Dayjs
  supplierDocNo?: string
  supplierDocDate?: dayjs.Dayjs
  remarks?: string
  items: GrnRowValues[]
}

export interface GrnFormDrawerProps {
  open: boolean
  onClose: () => void
  /** Omit to create a new GRN; pass an id to edit that one's header fields. */
  grnId?: string
}

const GrnFormDrawerInner: FC<GrnFormDrawerProps> = ({ open, onClose, grnId }) => {
  const { message } = App.useApp()
  const [form] = Form.useForm<GrnHeaderValues>()
  const isEdit = !!grnId

  const { data: grn, isLoading: loadingRecord } = useGrn(grnId)
  const { data: suppliers, select: suppliersSelect } = usePagedLookup(useSuppliers, {
    saved: savedLabels([[grn?.supplierId, grn?.supplierName]]),
  })
  const { data: locations, select: locationsSelect } = usePagedLookup(useLocations)
  const { data: grades } = useMaterialGradeList()
  const { mutateAsync: createGrnMutation, isPending: creating } = useCreateGrn()
  const { mutateAsync: updateGrnMutation, isPending: updating } = useUpdateGrn()

  const [selectedPoId, setSelectedPoId] = useState<string | undefined>(undefined)
  const [selectedPoItemIds, setSelectedPoItemIds] = useState<string[]>([])
  const [poItemInfo, setPoItemInfo] = useState<Record<string, PoItemInfo>>({})

  const supplierId = Form.useWatch('supplierId', form) as string | undefined

  // Only POs that still have something to receive (ERP-BE pending_only), then
  // the chosen PO's own pending lines for the PO Items picker below.
  const {
    options: poOptions,
    select: poSelect,
    filterOption: poFilterOption,
  } = usePendingPoOptions(supplierId)
  const { data: pendingPoItems } = usePurchaseOrderItems(
    { pendingOnly: true, purchaseOrderId: selectedPoId, perPage: 200 },
    !!selectedPoId,
  )
  // PO lines carry their item's tracking flags; the item list is only fetched
  // to fill them in from a server too old to send them.
  const { data: items } = useProcurementItems(
    false,
    pendingPoItems.some(row => row.batchTracking === undefined),
    ITEM_LOOKUP_PAGE_SIZE,
  )

  const supplierOptions = (suppliers ?? []).map(s => ({ label: s.name, value: s.id }))

  const poItemOptions = pendingPoItems
    .filter(row => row.purchaseOrderId === selectedPoId)
    .map(row => ({
      label: `${row.itemName ?? row.itemId} — Pending: ${row.pendingQty} ${row.uomName ?? ''}`,
      value: row.id,
    }))

  useEffect(() => {
    if (!open) return
    if (isEdit && grn) {
      form.setFieldsValue({
        supplierId: grn.supplierId,
        grnDate: dayjs(grn.grnDate),
        supplierDocNo: grn.supplierDocNo ?? undefined,
        supplierDocDate: grn.supplierDocDate ? dayjs(grn.supplierDocDate) : undefined,
        remarks: grn.remarks,
      })
    } else if (!isEdit) {
      form.resetFields()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, isEdit, grn?.id, form])

  const handleClose = () => {
    form.resetFields()
    setSelectedPoId(undefined)
    setSelectedPoItemIds([])
    onClose()
  }

  const handleSubmit = async () => {
    let values: GrnHeaderValues
    try {
      values = await form.validateFields()
    } catch {
      return
    }

    try {
      if (isEdit && grn) {
        await updateGrnMutation({
          id: grn.id,
          updatedAt: grn.updatedAt,
          payload: {
            supplierId: values.supplierId,
            supplierDocNo: values.supplierDocNo ?? null,
            supplierDocDate: values.supplierDocDate
              ? values.supplierDocDate.format('YYYY-MM-DD')
              : null,
            grnDate: values.grnDate.format('YYYY-MM-DD'),
            remarks: values.remarks,
          },
        })
      } else {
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
        await createGrnMutation({
          supplierId: values.supplierId,
          supplierDocNo: values.supplierDocNo ?? null,
          supplierDocDate: values.supplierDocDate
            ? values.supplierDocDate.format('YYYY-MM-DD')
            : null,
          grnDate: values.grnDate.format('YYYY-MM-DD'),
          remarks: values.remarks,
          items: itemRows,
        })
      }
      message.success(`GRN ${isEdit ? 'updated' : 'created'} successfully`)
      handleClose()
    } catch (error) {
      message.error(getErrorMessage(error))
    }
  }

  return (
    <FormDrawer
      loading={loadingRecord}
      title={isEdit ? 'Edit GRN' : 'New GRN'}
      status={isEdit && grn ? GRN_STATUS_BADGE[grn.status] : undefined}
      statusLabel={isEdit && grn ? GRN_STATUS_LABELS[grn.status] : undefined}
      open={open}
      width={960}
      onClose={handleClose}
      onSubmit={handleSubmit}
      submitting={creating || updating}
      submitText={isEdit ? 'Update GRN' : 'Save GRN'}
    >
      <Form form={form} layout="vertical" initialValues={{ grnDate: dayjs(), items: [] }}>
        <FormSection title="GRN Details">
          <div className="erp-form-grid is-3col">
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
            <Form.Item
              label="GRN Date"
              name="grnDate"
              rules={[{ required: true, message: 'GRN date is required' }]}
            >
              <DatePicker style={{ width: '100%' }} />
            </Form.Item>
            <Form.Item label="Supplier Doc No" name="supplierDocNo">
              <Input placeholder="Supplier challan no." />
            </Form.Item>
            <Form.Item label="Supplier Doc Date" name="supplierDocDate">
              <DatePicker style={{ width: '100%' }} />
            </Form.Item>
          </div>
          <Form.Item label="Remarks" name="remarks">
            <Input.TextArea rows={2} />
          </Form.Item>
        </FormSection>

        {isEdit ? (
          <FormSection title="Items">
            <Typography.Paragraph type="secondary" style={{ marginBottom: 12 }}>
              Items can&apos;t be changed after receipt.
            </Typography.Paragraph>
            <DataTable
              columns={[
                {
                  title: 'Item',
                  key: 'item',
                  render: (_: unknown, r: GrnItem) => (
                    <div>
                      <div style={{ fontWeight: 500 }}>{r.itemName ?? r.itemId}</div>
                      {r.itemCode && (
                        <div style={{ fontSize: 12, color: 'rgba(0,0,0,0.45)' }}>{r.itemCode}</div>
                      )}
                    </div>
                  ),
                },
                { title: 'Received Qty', dataIndex: 'receivedQty', key: 'receivedQty' },
                {
                  title: 'Rate',
                  dataIndex: 'rate',
                  key: 'rate',
                  align: 'right' as const,
                  render: (v: number | undefined) => (v ? `₹${v.toFixed(2)}` : '—'),
                },
                {
                  title: 'Batch / Heat / Serial',
                  key: 'tracking',
                  render: (_: unknown, r: GrnItem) => (
                    <Typography.Text style={{ fontSize: 12 }}>
                      {r.batchNo ?? '—'} / {r.heatNo ?? '—'} / {r.serialNo ?? '—'}
                    </Typography.Text>
                  ),
                },
                {
                  title: 'Location',
                  dataIndex: 'locationName',
                  key: 'locationName',
                  render: (v: string | undefined, r: GrnItem) => v ?? r.locationId,
                },
              ]}
              dataSource={grn?.items ?? []}
              rowKey="id"
              pagination={false}
              size="small"
            />
          </FormSection>
        ) : (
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
                    const poItem = pendingPoItems.find(row => row.id === poItemId)
                    if (!poItem) return
                    setPoItemInfo(prev => ({
                      ...prev,
                      [poItemId]: {
                        itemName: poItem.itemName,
                        uomName: poItem.uomName,
                        batchTracking: poItem.batchTracking,
                        heatTracking: poItem.heatTracking,
                        serialTracking: poItem.serialTracking,
                        pendingQty: poItem.pendingQty,
                      },
                    }))
                    add({
                      poItemId,
                      itemId: poItem.itemId,
                      receivedQty: poItem.pendingQty,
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
                        items={items}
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
        )}
      </Form>
    </FormDrawer>
  )
}

interface GrnItemRowProps {
  field: FormListFieldData
  form: FormInstance
  items: ProcurementItemOption[]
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
  items,
  locations,
  locationsSelect,
  grades,
  poItemInfo,
  onRemove,
}) => {
  const poItemId = Form.useWatch(['items', field.name, 'poItemId'], form) as string | undefined
  const itemId = Form.useWatch(['items', field.name, 'itemId'], form) as string | undefined
  const receivedQty = Form.useWatch(['items', field.name, 'receivedQty'], form) as
    number | undefined

  const info = poItemId ? poItemInfo[poItemId] : undefined
  const selectedItem = items.find(i => i.id === itemId)
  const tracking = info?.batchTracking !== undefined ? info : selectedItem
  const locationOptions = locations.map(l => ({ label: `${l.code} — ${l.name}`, value: l.id }))
  const gradeOptions = grades.map(g => ({ label: g.materialGrade, value: g.id }))

  return (
    <Card size="small" style={{ marginBottom: 12 }}>
      <div
        style={{
          overflowX: 'auto',
          maxWidth: '100%',
          WebkitOverflowScrolling: 'touch',
          paddingBottom: 4,
        }}
      >
        <div style={{ minWidth: 700 }}>
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: '2fr 1fr 1fr 1fr 1fr 1fr 32px',
              gap: '0 8px',
              alignItems: 'start',
            }}
          >
            <Form.Item name={[field.name, 'poItemId']} hidden>
              <Input />
            </Form.Item>
            <Form.Item name={[field.name, 'itemId']} hidden>
              <Input />
            </Form.Item>
            <div style={{ paddingTop: 6 }}>
              <Typography.Text strong>{info?.itemName ?? selectedItem?.name}</Typography.Text>
              <br />
              <Typography.Text type="secondary" style={{ fontSize: 12 }}>
                Pending: {info?.pendingQty ?? '—'} {info?.uomName ?? ''}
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
        </div>
      </div>
    </Card>
  )
}

export const GrnFormDrawer = deferMount(GrnFormDrawerInner)
