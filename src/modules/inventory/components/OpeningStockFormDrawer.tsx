import { DeleteOutlined, PlusOutlined } from '@ant-design/icons'
import {
  App,
  Button,
  Col,
  DatePicker,
  Form,
  Input,
  InputNumber,
  Row,
  Select,
  Typography,
} from 'antd'
import type { FormListFieldData } from 'antd'
import dayjs from 'dayjs'
import type { FC } from 'react'
import { getErrorMessage } from '@/api/client'
import { FormDrawer } from '@/components/ui/FormDrawer'
import { ItemGridHeader } from '@/components/ui/ItemGridHeader'
import { FormSection } from '@/components/ui/FormSection'
import { useProcurementItems } from '@/modules/procurement/hooks/useProcurementItems'
import type { ProcurementItemOption } from '@/modules/procurement/hooks/useProcurementItems'
import { useCreateOpeningStock } from '../hooks/useOpeningStocks'
import { useLocations } from '../hooks/useLocations'
import { deferMount } from '@/components/ui/deferMount'
import { usePagedLookup } from '@/hooks/usePagedLookup'
import type { LookupSelectProps } from '@/hooks/usePagedLookup'

interface ItemRowValues {
  itemId: string
  locationId: string
  batchNo?: string
  heatNo?: string
  serialNo?: string
  qty: number
  rate?: number
  remarks?: string
}

interface OpeningStockFormValues {
  entryDate: dayjs.Dayjs
  remarks?: string
  items: ItemRowValues[]
}

export interface OpeningStockFormDrawerProps {
  open: boolean
  onClose: () => void
}

const OpeningStockFormDrawerInner: FC<OpeningStockFormDrawerProps> = ({ open, onClose }) => {
  const { message } = App.useApp()
  const [form] = Form.useForm<OpeningStockFormValues>()

  const { data: items, select: itemsSelect } = useProcurementItems(false)
  const { data: locations, select: locationsSelect } = usePagedLookup(useLocations)
  const { mutateAsync: createEntry, isPending: creating } = useCreateOpeningStock()

  const locationOptions = locations.map(l => ({ label: l.name, value: l.id }))

  const handleClose = () => {
    form.resetFields()
    onClose()
  }

  const handleSubmit = async () => {
    const values = await form.validateFields()
    try {
      await createEntry({
        entryDate: values.entryDate.format('YYYY-MM-DD'),
        remarks: values.remarks,
        items: values.items.map(row => ({
          itemId: row.itemId,
          locationId: row.locationId,
          batchNo: row.batchNo,
          heatNo: row.heatNo,
          serialNo: row.serialNo,
          qty: row.qty,
          rate: row.rate,
          remarks: row.remarks,
        })),
      })
      message.success('Opening stock posted')
      handleClose()
    } catch (error) {
      message.error(getErrorMessage(error))
    }
  }

  return (
    <FormDrawer
      title="New Opening Stock"
      open={open}
      width={1000}
      onClose={handleClose}
      onSubmit={handleSubmit}
      submitting={creating}
      submitText="Post Opening Stock"
    >
      <Form form={form} layout="vertical" initialValues={{ entryDate: dayjs(), items: [{}] }}>
        <FormSection title="Entry Details">
          <Row gutter={24}>
            <Col xs={24} sm={12} md={8}>
              <Form.Item
                label="Entry Date"
                name="entryDate"
                rules={[{ required: true, message: 'Date is required' }]}
              >
                {/* ERP-BE rejects a future entry date. */}
                <DatePicker
                  style={{ width: '100%' }}
                  disabledDate={date => date.isAfter(dayjs(), 'day')}
                />
              </Form.Item>
            </Col>
            <Col xs={24} md={16}>
              <Form.Item label="Remarks" name="remarks">
                <Input placeholder="e.g. Go-live stock count" />
              </Form.Item>
            </Col>
          </Row>
          <Typography.Text type="secondary">
            Posting adds this quantity straight to the stock ledger — there is no approval step.
          </Typography.Text>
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
                  <div style={{ minWidth: 1000 }}>
                    <ItemGridHeader
                      template={
                        'minmax(230px, 2.2fr) minmax(140px, 1.4fr) 1fr 1fr 1fr 90px 90px 32px'
                      }
                      labels={[
                        'Item',
                        'Location',
                        'Batch No',
                        'Heat No',
                        'Serial No',
                        'Qty',
                        'Rate',
                        '',
                      ]}
                    />
                    {fields.map(field => (
                      <OpeningStockItemRow
                        key={field.key}
                        field={field}
                        items={items}
                        itemsSelect={itemsSelect}
                        locationOptions={locationOptions}
                        locationsSelect={locationsSelect}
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
    </FormDrawer>
  )
}

interface OpeningStockItemRowProps {
  field: FormListFieldData
  items: ProcurementItemOption[]
  /** Search, "Load more" and pick memory for the item dropdown. */
  itemsSelect?: LookupSelectProps
  locationOptions: { label: string; value: string }[]
  /** Search, "Load more" and pick memory for the dropdown fed by locationOptions. */
  locationsSelect?: LookupSelectProps
  onRemove: () => void
}

const OpeningStockItemRow: FC<OpeningStockItemRowProps> = ({
  field,
  items,
  itemsSelect,
  locationOptions,
  locationsSelect,
  onRemove,
}) => {
  const selectedItemId = Form.useWatch(['items', field.name, 'itemId']) as string | undefined
  const selectedItem = items.find(i => i.id === selectedItemId)
  const itemOptions = items.map(i => ({ label: `${i.code} — ${i.name}`, value: i.id }))

  const searchFilter = (input: string, option?: { label?: string }) =>
    String(option?.label ?? '')
      .toLowerCase()
      .includes(input.toLowerCase())

  return (
    <div
      className="erp-item-grid"
      style={{
        display: 'grid',
        gridTemplateColumns: 'minmax(230px, 2.2fr) minmax(140px, 1.4fr) 1fr 1fr 1fr 90px 90px 32px',
        gap: '0 8px',
        alignItems: 'start',
      }}
    >
      <Form.Item name={[field.name, 'itemId']} rules={[{ required: true, message: 'Required' }]}>
        <Select
          placeholder="Select item"
          {...itemsSelect}
          options={itemOptions}
          showSearch
          filterOption={searchFilter}
        />
      </Form.Item>
      <Form.Item
        name={[field.name, 'locationId']}
        rules={[{ required: true, message: 'Required' }]}
      >
        <Select
          placeholder="Location"
          {...locationsSelect}
          options={locationOptions}
          showSearch
          filterOption={searchFilter}
        />
      </Form.Item>
      <Form.Item
        name={[field.name, 'batchNo']}
        rules={
          selectedItem?.batchTracking
            ? [{ required: true, message: 'Batch no. required for this item' }]
            : []
        }
      >
        <Input placeholder={selectedItem?.batchTracking ? 'Batch No (required)' : 'Batch No'} />
      </Form.Item>
      <Form.Item
        name={[field.name, 'heatNo']}
        rules={
          selectedItem?.heatTracking
            ? [{ required: true, message: 'Heat no. required for this item' }]
            : []
        }
      >
        <Input placeholder={selectedItem?.heatTracking ? 'Heat No (required)' : 'Heat No'} />
      </Form.Item>
      <Form.Item
        name={[field.name, 'serialNo']}
        rules={
          selectedItem?.serialTracking
            ? [{ required: true, message: 'Serial no. required for this item' }]
            : []
        }
      >
        <Input placeholder={selectedItem?.serialTracking ? 'Serial No (required)' : 'Serial No'} />
      </Form.Item>
      <Form.Item name={[field.name, 'qty']} rules={[{ required: true, message: 'Required' }]}>
        <InputNumber
          placeholder={selectedItem?.uomName ? `Qty (${selectedItem.uomName})` : 'Qty'}
          min={0.001}
          style={{ width: '100%' }}
        />
      </Form.Item>
      <Form.Item name={[field.name, 'rate']}>
        <InputNumber placeholder="Rate" min={0} style={{ width: '100%' }} />
      </Form.Item>
      <Button type="text" danger icon={<DeleteOutlined />} onClick={onRemove} />
    </div>
  )
}

export const OpeningStockFormDrawer = deferMount(OpeningStockFormDrawerInner)
