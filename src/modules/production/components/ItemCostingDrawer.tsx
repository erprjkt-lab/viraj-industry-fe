import { DeleteOutlined, PlusOutlined } from '@ant-design/icons'
import {
  App,
  Button,
  Checkbox,
  Col,
  Form,
  Input,
  InputNumber,
  Row,
  Select,
  Statistic,
  Typography,
} from 'antd'
import type { FC } from 'react'
import { useEffect } from 'react'
import { getErrorMessage } from '@/api/client'
import { FormDrawer } from '@/components/ui/FormDrawer'
import { FormSection } from '@/components/ui/FormSection'
import { ItemGridHeader } from '@/components/ui/ItemGridHeader'
import { deferMount } from '@/components/ui/deferMount'
import { savedLabels, usePagedLookup } from '@/hooks/usePagedLookup'
import { useFinishedGoodLookup } from '@/modules/masters/hooks/useFinishedGoods'
import type { ItemCosting } from '@/types/production'
import {
  COSTING_TEMPLATE,
  isFixedRow,
  rowCosting,
  useLabourCosts,
  useSaveItemCosting,
} from '../hooks/useCosting'

interface RowValues {
  id?: string
  materialName: string
  /** A flat ₹/kg amount rather than rate × use ÷ batch. */
  fixed: boolean
  rate: number
  /** Blank = the costing's batch. */
  batch?: number
  useMaterial?: number
}

interface FormValues {
  itemId: string
  batch: number
  castingPrice: number
  rows: RowValues[]
}

const GRID = 'minmax(170px, 2fr) 60px 100px 100px 100px 100px 32px'

/** Costing of one row as ERP-BE will compute it. */
const costOf = (row: Partial<RowValues> | undefined, headerBatch?: number) =>
  row?.fixed ? (row.rate ?? 0) : rowCosting(row?.rate, row?.useMaterial, row?.batch ?? headerBatch)

const money = (value: number) => value.toFixed(2)

export interface ItemCostingDrawerProps {
  open: boolean
  costing?: ItemCosting
  onClose: () => void
}

const ItemCostingDrawerInner: FC<ItemCostingDrawerProps> = ({ open, costing, onClose }) => {
  const { message } = App.useApp()
  const [form] = Form.useForm<FormValues>()
  const { mutateAsync: save, isPending } = useSaveItemCosting()
  const { data: items, select: itemsSelect } = usePagedLookup(useFinishedGoodLookup, {
    saved: savedLabels([
      [costing?.itemId, [costing?.itemCode, costing?.itemName].filter(Boolean).join(' — ')],
    ]),
  })
  // Newest month first on ERP-BE — the sheet's Labour row comes from it.
  const { data: labourCosts } = useLabourCosts({ perPage: 1 })
  const labourPerKg = labourCosts[0]?.costPerKg

  const headerBatch = Form.useWatch('batch', form)
  const castingPrice = Form.useWatch('castingPrice', form) ?? 0
  const rows = Form.useWatch('rows', form) ?? []
  const totalCost = rows.reduce((sum, row) => sum + costOf(row, headerBatch), 0)
  const difference = totalCost - castingPrice

  useEffect(() => {
    if (!open) return
    if (costing) {
      form.setFieldsValue({
        itemId: costing.itemId,
        batch: costing.batch,
        castingPrice: costing.castingPrice,
        rows: costing.rows.map(row => ({
          id: row.id,
          materialName: row.materialName,
          fixed: isFixedRow(row),
          rate: row.rate,
          batch: row.batch === costing.batch ? undefined : row.batch,
          useMaterial: row.useMaterial,
        })),
      })
    } else if (!form.isFieldsTouched()) {
      // A new costing starts from the costing sheet's rows; re-run once the
      // latest labour cost arrives, until the user starts typing.
      form.setFieldsValue({
        rows: COSTING_TEMPLATE.map(row => ({
          materialName: row.materialName,
          fixed: !!row.fixed,
          rate: row.materialName === 'Labour' && labourPerKg != null ? labourPerKg : row.rate,
          batch: row.batch,
          useMaterial: row.useMaterial,
        })),
      })
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, costing?.id, labourPerKg])

  const handleClose = () => {
    form.resetFields()
    onClose()
  }

  const handleSubmit = async () => {
    const values = await form.validateFields()
    const formRows = values.rows ?? []
    const kept = new Set(formRows.map(row => row.id).filter(Boolean))
    try {
      await save({
        id: costing?.id,
        removedRowIds: (costing?.rows ?? []).map(r => r.id).filter(id => !kept.has(id)),
        payload: {
          item_id: Number(values.itemId),
          batch: values.batch,
          casting_price: values.castingPrice,
          items: formRows.map((row, index) => ({
            ...(row.id ? { id: Number(row.id) } : {}),
            material_name: row.materialName,
            rate: row.rate ?? 0,
            batch: row.fixed ? 1 : (row.batch ?? values.batch),
            use_material: row.fixed ? 1 : (row.useMaterial ?? 0),
            sequence_no: index,
          })),
        },
      })
      message.success(costing ? 'Costing updated' : 'Costing saved')
      handleClose()
    } catch (error) {
      message.error(getErrorMessage(error))
    }
  }

  return (
    <FormDrawer
      title={costing ? 'Edit Item Costing' : 'New Item Costing'}
      open={open}
      width={960}
      onClose={handleClose}
      onSubmit={handleSubmit}
      submitting={isPending}
      submitText={costing ? 'Save Costing' : 'Create Costing'}
    >
      <Form form={form} layout="vertical">
        <FormSection title="Casting">
          <Row gutter={16}>
            <Col xs={24} md={12}>
              <Form.Item
                label="Item"
                name="itemId"
                rules={[{ required: true, message: 'Item is required' }]}
              >
                <Select
                  showSearch
                  placeholder="Select item"
                  {...itemsSelect}
                  options={items.map(i => ({ label: `${i.code} — ${i.name}`, value: i.id }))}
                  filterOption={(input, option) =>
                    String(option?.label ?? '')
                      .toLowerCase()
                      .includes(input.toLowerCase())
                  }
                />
              </Form.Item>
            </Col>
            <Col xs={12} md={6}>
              <Form.Item
                label="Batch (kg)"
                name="batch"
                rules={[{ required: true, message: 'Required' }]}
              >
                <InputNumber min={0.001} style={{ width: '100%' }} placeholder="e.g. 315" />
              </Form.Item>
            </Col>
            <Col xs={12} md={6}>
              <Form.Item
                label="Casting Price (₹/kg)"
                name="castingPrice"
                rules={[{ required: true, message: 'Required' }]}
              >
                <InputNumber min={0} style={{ width: '100%' }} />
              </Form.Item>
            </Col>
          </Row>
        </FormSection>

        <FormSection title="Cost Breakdown (₹ per kg)">
          <Typography.Paragraph type="secondary" style={{ marginTop: 0 }}>
            Costing = Rate × Use Material ÷ Batch. Tick <b>Fixed</b> for a flat ₹/kg amount (Light,
            Labour, Clean Cost…). Leave Batch blank to use the casting batch.
          </Typography.Paragraph>
          <Form.List name="rows">
            {(fields, { add, remove }) => (
              <>
                <div style={{ overflowX: 'auto' }}>
                  <div style={{ minWidth: 760 }}>
                    <ItemGridHeader
                      template={GRID}
                      labels={['Name', 'Fixed', 'Rate', 'Batch', 'Use Material', 'Costing', '']}
                    />
                    {fields.map(field => {
                      const row = rows[field.name]
                      return (
                        <div
                          key={field.key}
                          className="erp-item-grid"
                          style={{ display: 'grid', gridTemplateColumns: GRID, gap: '0 8px' }}
                        >
                          <Form.Item
                            name={[field.name, 'materialName']}
                            rules={[{ required: true, message: 'Required' }]}
                          >
                            <Input maxLength={150} />
                          </Form.Item>
                          <Form.Item name={[field.name, 'fixed']} valuePropName="checked">
                            <Checkbox />
                          </Form.Item>
                          <Form.Item
                            name={[field.name, 'rate']}
                            rules={[{ required: true, message: 'Required' }]}
                          >
                            <InputNumber min={0} style={{ width: '100%' }} />
                          </Form.Item>
                          <Form.Item name={[field.name, 'batch']}>
                            <InputNumber
                              min={0.001}
                              style={{ width: '100%' }}
                              disabled={row?.fixed}
                              placeholder={row?.fixed ? '—' : String(headerBatch ?? 'Batch')}
                            />
                          </Form.Item>
                          <Form.Item name={[field.name, 'useMaterial']}>
                            <InputNumber
                              min={0}
                              style={{ width: '100%' }}
                              disabled={row?.fixed}
                              placeholder={row?.fixed ? '—' : '0'}
                            />
                          </Form.Item>
                          <Typography.Text style={{ lineHeight: '32px', textAlign: 'right' }}>
                            {costOf(row, headerBatch).toFixed(4)}
                          </Typography.Text>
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
                <Button
                  type="dashed"
                  icon={<PlusOutlined />}
                  onClick={() => add({ fixed: false, rate: 0 })}
                  style={{ width: '100%', marginTop: 8 }}
                >
                  Add Row
                </Button>
              </>
            )}
          </Form.List>
        </FormSection>

        <Row gutter={16}>
          <Col span={8}>
            <Statistic title="Total Cost (₹/kg)" value={money(totalCost)} />
          </Col>
          <Col span={8}>
            <Statistic title="Casting Price (₹/kg)" value={money(castingPrice)} />
          </Col>
          <Col span={8}>
            {/* Same sign as the sheet: below zero means the price covers the cost. */}
            <Statistic
              title="Difference (Cost − Price)"
              value={money(difference)}
              valueStyle={{ color: difference > 0 ? '#cf1322' : '#389e0d' }}
            />
          </Col>
        </Row>
      </Form>
    </FormDrawer>
  )
}

export const ItemCostingDrawer = deferMount(ItemCostingDrawerInner)
