import { DeleteOutlined, PlusOutlined } from '@ant-design/icons'
import { App, Button, Col, DatePicker, Form, Input, InputNumber, Row, Select, Switch } from 'antd'
import dayjs from 'dayjs'
import type { Dayjs } from 'dayjs'
import type { FC } from 'react'
import { useEffect } from 'react'
import { getErrorMessage } from '@/api/client'
import { FormDrawer } from '@/components/ui/FormDrawer'
import { FormSection } from '@/components/ui/FormSection'
import { ItemGridHeader } from '@/components/ui/ItemGridHeader'
import { deferMount } from '@/components/ui/deferMount'
import { savedLabels, usePagedLookup } from '@/hooks/usePagedLookup'
import { useEmployees } from '@/modules/hr/hooks/useEmployees'
import { useMachines } from '@/modules/masters/hooks/useMachines'
import type { FrequencyUnit, MaintenanceSchedule } from '@/types/maintenance'
import { useSaveMaintenanceSchedule } from '../hooks/useMaintenance'
import { searchFilter } from './searchFilter'

export const FREQUENCY_UNITS: { label: string; value: FrequencyUnit }[] = [
  { label: 'Days', value: 'days' },
  { label: 'Weeks', value: 'weeks' },
  { label: 'Months', value: 'months' },
  { label: 'Run hours', value: 'run_hours' },
]

interface ItemValues {
  id?: string
  itemText: string
  frequencyValue: number
  frequencyUnit: FrequencyUnit
  nextDueAt: Dayjs
}

interface FormValues {
  machineId: string
  title: string
  assignedTo?: string
  active: boolean
  items: ItemValues[]
}

const GRID = 'minmax(220px, 3fr) 90px 120px 150px 32px'

export interface ScheduleDrawerProps {
  open: boolean
  schedule?: MaintenanceSchedule
  onClose: () => void
}

const ScheduleDrawerInner: FC<ScheduleDrawerProps> = ({ open, schedule, onClose }) => {
  const { message } = App.useApp()
  const [form] = Form.useForm<FormValues>()
  const { mutateAsync: save, isPending } = useSaveMaintenanceSchedule()

  const { data: machines, select: machinesSelect } = usePagedLookup(useMachines, {
    saved: savedLabels([[schedule?.machineId, schedule?.machineName]]),
  })
  const { data: employees, select: employeesSelect } = usePagedLookup(useEmployees, {
    saved: savedLabels([[schedule?.assignedTo, schedule?.assigneeName]]),
  })

  useEffect(() => {
    if (!open) return
    if (schedule)
      form.setFieldsValue({
        machineId: schedule.machineId,
        title: schedule.title,
        assignedTo: schedule.assignedTo,
        active: schedule.active,
        items: schedule.items.map(item => ({
          id: item.id,
          itemText: item.itemText,
          frequencyValue: item.frequencyValue,
          frequencyUnit: item.frequencyUnit,
          nextDueAt: dayjs(item.nextDueAt),
        })),
      })
    else form.resetFields()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, schedule?.id])

  const handleClose = () => {
    form.resetFields()
    onClose()
  }

  const handleSubmit = async () => {
    const values = await form.validateFields()
    const items = values.items ?? []
    const keptIds = new Set(items.map(item => item.id).filter(Boolean))
    try {
      await save({
        id: schedule?.id,
        removedItemIds: (schedule?.items ?? []).map(i => i.id).filter(id => !keptIds.has(id)),
        payload: {
          machine_id: Number(values.machineId),
          title: values.title,
          assigned_to: values.assignedTo ? Number(values.assignedTo) : null,
          status: values.active ? 1 : 0,
          items: items.map((item, index) => ({
            ...(item.id ? { id: Number(item.id) } : {}),
            item_text: item.itemText,
            frequency_value: item.frequencyValue,
            frequency_unit: item.frequencyUnit,
            next_due_at: item.nextDueAt.format('YYYY-MM-DD'),
            sequence_no: index,
          })),
        },
      })
      message.success(schedule ? 'Schedule updated' : 'Schedule created')
      handleClose()
    } catch (error) {
      message.error(getErrorMessage(error))
    }
  }

  return (
    <FormDrawer
      title={schedule ? 'Edit Maintenance Schedule' : 'New Maintenance Schedule'}
      open={open}
      width={860}
      onClose={handleClose}
      onSubmit={handleSubmit}
      submitting={isPending}
      submitText={schedule ? 'Save Schedule' : 'Create Schedule'}
    >
      <Form
        form={form}
        layout="vertical"
        initialValues={{ active: true, items: [{ frequencyUnit: 'days', nextDueAt: dayjs() }] }}
      >
        <FormSection title="Schedule">
          <Row gutter={16}>
            <Col xs={24} sm={12}>
              <Form.Item
                label="Machine"
                name="machineId"
                rules={[{ required: true, message: 'Machine is required' }]}
              >
                <Select
                  showSearch
                  placeholder="Select machine"
                  {...machinesSelect}
                  options={machines.map(m => ({ label: `${m.code} — ${m.name}`, value: m.id }))}
                  filterOption={searchFilter}
                />
              </Form.Item>
            </Col>
            <Col xs={24} sm={12}>
              <Form.Item
                label="Title"
                name="title"
                rules={[{ required: true, message: 'Title is required' }]}
              >
                <Input maxLength={150} placeholder="e.g. Monthly PM — CNC 01" />
              </Form.Item>
            </Col>
            <Col xs={24} sm={12}>
              <Form.Item label="Assigned To" name="assignedTo">
                <Select
                  allowClear
                  showSearch
                  placeholder="Select employee"
                  {...employeesSelect}
                  options={employees.map(e => ({ label: e.fullName, value: e.id }))}
                  filterOption={searchFilter}
                />
              </Form.Item>
            </Col>
            <Col xs={24} sm={12}>
              <Form.Item label="Active" name="active" valuePropName="checked">
                <Switch />
              </Form.Item>
            </Col>
          </Row>
        </FormSection>

        <FormSection title="Checklist">
          <Form.List name="items">
            {(fields, { add, remove }) => (
              <>
                <div style={{ overflowX: 'auto' }}>
                  <div style={{ minWidth: 640 }}>
                    <ItemGridHeader
                      template={GRID}
                      labels={['Check point', 'Every', 'Unit', 'Next due', '']}
                    />
                    {fields.map(field => (
                      <div
                        key={field.key}
                        className="erp-item-grid"
                        style={{ display: 'grid', gridTemplateColumns: GRID, gap: '0 8px' }}
                      >
                        <Form.Item name={[field.name, 'id']} hidden>
                          <Input />
                        </Form.Item>
                        <Form.Item
                          name={[field.name, 'itemText']}
                          rules={[{ required: true, message: 'Required' }]}
                        >
                          <Input maxLength={255} placeholder="e.g. Check spindle oil level" />
                        </Form.Item>
                        <Form.Item
                          name={[field.name, 'frequencyValue']}
                          rules={[{ required: true, message: 'Required' }]}
                        >
                          <InputNumber min={1} precision={0} style={{ width: '100%' }} />
                        </Form.Item>
                        <Form.Item
                          name={[field.name, 'frequencyUnit']}
                          rules={[{ required: true, message: 'Required' }]}
                        >
                          <Select options={FREQUENCY_UNITS} />
                        </Form.Item>
                        <Form.Item
                          name={[field.name, 'nextDueAt']}
                          rules={[{ required: true, message: 'Required' }]}
                        >
                          <DatePicker style={{ width: '100%' }} format="DD-MM-YYYY" />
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
                <Button
                  type="dashed"
                  icon={<PlusOutlined />}
                  onClick={() => add({ frequencyUnit: 'days', nextDueAt: dayjs() })}
                  style={{ width: '100%', marginTop: 8 }}
                >
                  Add Check Point
                </Button>
              </>
            )}
          </Form.List>
        </FormSection>
      </Form>
    </FormDrawer>
  )
}

export const ScheduleDrawer = deferMount(ScheduleDrawerInner)
