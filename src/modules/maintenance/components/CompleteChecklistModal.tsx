import { App, DatePicker, Form, Input, Select, Typography } from 'antd'
import dayjs from 'dayjs'
import type { Dayjs } from 'dayjs'
import type { FC } from 'react'
import { getErrorMessage } from '@/api/client'
import { Modal } from '@/components/ui/Modal'
import { usePagedLookup } from '@/hooks/usePagedLookup'
import { useEmployees } from '@/modules/hr/hooks/useEmployees'
import type { ChecklistItem } from '@/types/maintenance'
import { useCompleteChecklistItem } from '../hooks/useMaintenance'
import { searchFilter } from './searchFilter'

interface FormValues {
  completedAt: Dayjs
  performedBy?: string
  measuredValue?: string
  description?: string
  nextDueAt?: Dayjs
}

export interface CompleteChecklistModalProps {
  item?: ChecklistItem
  onClose: () => void
}

/** Logs a preventive check as done; ERP-BE then rolls its next due date forward. */
export const CompleteChecklistModal: FC<CompleteChecklistModalProps> = ({ item, onClose }) => {
  const { message } = App.useApp()
  const [form] = Form.useForm<FormValues>()
  const { mutateAsync: complete, isPending } = useCompleteChecklistItem()
  const { data: employees, select: employeesSelect } = usePagedLookup(useEmployees, {
    enabled: !!item,
  })
  // ERP-BE can't count run-hours forward by itself, so the next due date is asked for.
  const runHours = item?.frequencyUnit === 'run_hours'

  const handleOk = async () => {
    if (!item) return
    const values = await form.validateFields()
    try {
      await complete({
        id: item.id,
        payload: {
          completed_at: values.completedAt.toISOString(),
          next_due_at: values.nextDueAt?.format('YYYY-MM-DD'),
          performed_by: values.performedBy ? Number(values.performedBy) : undefined,
          measured_value: values.measuredValue || null,
          description: values.description || null,
        },
      })
      message.success('Check point marked done')
      onClose()
    } catch (error) {
      message.error(getErrorMessage(error))
    }
  }

  return (
    <Modal
      title="Mark check point done"
      open={!!item}
      onOk={handleOk}
      onCancel={onClose}
      okText="Mark Done"
      confirmLoading={isPending}
      destroyOnHidden
    >
      <Typography.Paragraph type="secondary">
        {item?.machineName ? `${item.machineName} — ` : ''}
        {item?.itemText}
      </Typography.Paragraph>
      <Form form={form} layout="vertical" preserve={false} initialValues={{ completedAt: dayjs() }}>
        <Form.Item
          label="Done On"
          name="completedAt"
          rules={[{ required: true, message: 'Required' }]}
        >
          <DatePicker
            showTime={{ format: 'HH:mm' }}
            format="DD-MM-YYYY HH:mm"
            style={{ width: '100%' }}
          />
        </Form.Item>
        <Form.Item label="Done By" name="performedBy" extra="Defaults to you when left blank.">
          <Select
            allowClear
            showSearch
            placeholder="Select employee"
            {...employeesSelect}
            options={employees.map(e => ({ label: e.fullName, value: e.id }))}
            filterOption={searchFilter}
          />
        </Form.Item>
        <Form.Item label="Measured Value" name="measuredValue">
          <Input maxLength={100} placeholder="e.g. 2.5 bar" />
        </Form.Item>
        <Form.Item label="Remarks" name="description">
          <Input.TextArea rows={2} />
        </Form.Item>
        <Form.Item
          label="Next Due"
          name="nextDueAt"
          rules={runHours ? [{ required: true, message: 'Required for run-hour checks' }] : []}
          extra={runHours ? undefined : 'Leave blank to schedule from the frequency.'}
        >
          <DatePicker style={{ width: '100%' }} format="DD-MM-YYYY" />
        </Form.Item>
      </Form>
    </Modal>
  )
}
