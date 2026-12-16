import { DeleteOutlined, PlusOutlined } from '@ant-design/icons'
import {
  App,
  Button,
  Col,
  Form,
  Input,
  InputNumber,
  Row,
  Select,
  Statistic,
  Tooltip,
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
import type { CostingFormulaType } from '@/types/api/production'
import type { ItemCosting } from '@/types/production'
import {
  COSTING_TEMPLATE,
  FORMULAS,
  rowCosting,
  useLabourCosts,
  useSaveItemCosting,
} from '../hooks/useCosting'

interface RowValues {
  id?: string
  materialName: string
  formulaType: CostingFormulaType
  rate: number
  /** Only for the formulas that take one — see FORMULAS[...].rate2. */
  rate2?: number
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

const GRID = 'minmax(150px, 2fr) 150px 95px 110px 90px 95px 90px 32px'

const formulaOf = (row: Partial<RowValues> | undefined) => FORMULAS[row?.formulaType ?? 'standard']

/** Costing of one row as ERP-BE will compute it. */
const costOf = (row: Partial<RowValues> | undefined, headerBatch?: number) =>
  rowCosting({
    formulaType: row?.formulaType,
    rate: row?.rate,
    rate2: row?.rate2,
    useMaterial: row?.useMaterial,
    batch: row?.batch ?? headerBatch,
  })

const FORMULA_OPTIONS = (Object.keys(FORMULAS) as CostingFormulaType[]).map(value => ({
  value,
  label: FORMULAS[value].label,
}))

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
        rows: costing.rows.map(row => {
          const { usesBatch, rate2 } = FORMULAS[row.formulaType]
          return {
            id: row.id,
            materialName: row.materialName,
            formulaType: row.formulaType,
            rate: row.rate,
            rate2: rate2 ? row.rate2 : undefined,
            batch: usesBatch && row.batch !== costing.batch ? row.batch : undefined,
            useMaterial: usesBatch ? row.useMaterial : undefined,
          }
        }),
      })
    } else if (!form.isFieldsTouched()) {
      // A new costing starts from the costing sheet's rows; re-run once the
      // latest labour cost arrives, until the user starts typing.
      form.setFieldsValue({
        rows: COSTING_TEMPLATE.map(row => ({
          materialName: row.materialName,
          formulaType: row.formulaType,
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
          items: formRows.map((row, index) => {
            const { usesBatch, rate2 } = formulaOf(row)
            return {
              ...(row.id ? { id: Number(row.id) } : {}),
              material_name: row.materialName,
              formula_type: row.formulaType ?? 'standard',
              rate: row.rate ?? 0,
              rate2: rate2 ? (row.rate2 ?? 0) : 0,
              batch: usesBatch ? (row.batch ?? values.batch) : values.batch,
              use_material: usesBatch ? (row.useMaterial ?? 0) : 0,
              sequence_no: index,
            }
          }),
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
      width={1080}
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
          <div
            style={{
              background: '#f8fafc',
              border: '1px solid #e2e8f0',
              borderRadius: 6,
              padding: '8px 12px',
              marginBottom: 12,
              fontSize: 12,
            }}
          >
            <Typography.Text strong style={{ fontSize: 12 }}>
              Pick a Formula for each row — the Costing column works it out:
            </Typography.Text>
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'max-content max-content 1fr',
                gap: '2px 16px',
                marginTop: 4,
              }}
            >
              {FORMULA_OPTIONS.map(({ value, label }) => (
                <div key={value} style={{ display: 'contents' }}>
                  <Typography.Text style={{ fontSize: 12 }} strong>
                    {label}
                  </Typography.Text>
                  <Typography.Text style={{ fontSize: 12 }} code>
                    {FORMULAS[value].formula}
                  </Typography.Text>
                  <Typography.Text style={{ fontSize: 12 }} type="secondary">
                    {FORMULAS[value].hint}
                    {FORMULAS[value].rate2 && ` · Rate 2 = ${FORMULAS[value].rate2}`}
                  </Typography.Text>
                </div>
              ))}
            </div>
            <Typography.Text
              type="secondary"
              style={{ fontSize: 12, display: 'block', marginTop: 4 }}
            >
              Leave Batch blank to use the casting batch above. Fields a formula doesn't use are
              greyed out.
            </Typography.Text>
          </div>
          <Form.List name="rows">
            {(fields, { add, remove }) => (
              <>
                <div style={{ overflowX: 'auto' }}>
                  <div style={{ minWidth: 900 }}>
                    <ItemGridHeader
                      template={GRID}
                      labels={[
                        'Name',
                        'Formula',
                        'Rate',
                        'Rate 2',
                        'Batch',
                        'Use Material',
                        'Costing',
                        '',
                      ]}
                    />
                    {fields.map(field => {
                      const row = rows[field.name]
                      const formula = formulaOf(row)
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
                          <Form.Item name={[field.name, 'formulaType']}>
                            <Select options={FORMULA_OPTIONS} popupMatchSelectWidth={false} />
                          </Form.Item>
                          <Form.Item
                            name={[field.name, 'rate']}
                            rules={[{ required: true, message: 'Required' }]}
                          >
                            <InputNumber min={0} style={{ width: '100%' }} />
                          </Form.Item>
                          <Form.Item name={[field.name, 'rate2']}>
                            <InputNumber
                              min={0}
                              style={{ width: '100%' }}
                              disabled={!formula.rate2}
                              placeholder={formula.rate2 ?? '—'}
                            />
                          </Form.Item>
                          <Form.Item name={[field.name, 'batch']}>
                            <InputNumber
                              min={0.001}
                              style={{ width: '100%' }}
                              disabled={!formula.usesBatch}
                              placeholder={formula.usesBatch ? String(headerBatch ?? 'Batch') : '—'}
                            />
                          </Form.Item>
                          <Form.Item name={[field.name, 'useMaterial']}>
                            <InputNumber
                              min={0}
                              style={{ width: '100%' }}
                              disabled={!formula.usesBatch}
                              placeholder={formula.usesBatch ? '0' : '—'}
                            />
                          </Form.Item>
                          <Tooltip title={formula.formula}>
                            <Typography.Text style={{ lineHeight: '32px', textAlign: 'right' }}>
                              {costOf(row, headerBatch).toFixed(4)}
                            </Typography.Text>
                          </Tooltip>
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
                  onClick={() => add({ formulaType: 'standard', rate: 0 })}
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
