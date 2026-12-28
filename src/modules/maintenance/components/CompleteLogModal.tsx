import { App, DatePicker, Form, InputNumber } from 'antd'
import dayjs from 'dayjs'
import type { Dayjs } from 'dayjs'
import type { FC } from 'react'
import { useEffect } from 'react'
import { getErrorMessage } from '@/api/client'
import { Modal } from '@/components/ui/Modal'
import type { MaintenanceLog } from '@/types/maintenance'
import { formatDateTime } from '@/utils/date'
import { useCompleteMaintenanceLog } from '../hooks/useMaintenance'
import { notBefore, notInFuture } from './repairTimeRules'

export interface CompleteLogModalProps {
  log?: MaintenanceLog
  onClose: () => void
}

/** Closes an in-progress repair; ERP-BE works the downtime out from its start time. */
export const CompleteLogModal: FC<CompleteLogModalProps> = ({ log, onClose }) => {
  const { message } = App.useApp()
  const [form] = Form.useForm<{ startedAt: Dayjs; completedAt: Dayjs; cost?: number }>()
  const { mutateAsync: complete, isPending } = useCompleteMaintenanceLog()

  useEffect(() => {
    if (log)
      form.setFieldsValue({
        startedAt: log.startedAt ? dayjs(log.startedAt) : undefined,
        completedAt: dayjs(),
        cost: undefined,
      })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [log?.id])

  const handleOk = async () => {
    if (!log) return
    // The form shows its own errors, so a failed check just stops here.
    const values = await form.validateFields().catch(() => undefined)
    if (!values) return
    try {
      await complete({
        id: log.id,
        payload: {
          started_at: values.startedAt.toISOString(),
          completed_at: values.completedAt.toISOString(),
          cost: values.cost ?? null,
        },
      })
      message.success('Maintenance marked done')
      onClose()
    } catch (error) {
      message.error(getErrorMessage(error))
    }
  }

  return (
    <Modal
      title={`Mark maintenance done — ${log?.machineName ?? ''}`}
      open={!!log}
      onOk={handleOk}
      onCancel={onClose}
      okText="Mark Done"
      confirmLoading={isPending}
      destroyOnHidden
    >
      <Form form={form} layout="vertical" preserve={false}>
        <Form.Item
          label="Repair Start Time"
          name="startedAt"
          extra={log?.reportedAt ? `Breakdown: ${formatDateTime(log.reportedAt)}` : undefined}
          rules={[
            { required: true, message: 'Required' },
            notBefore(log?.reportedAt, 'Cannot be before the breakdown'),
            notInFuture,
          ]}
        >
          <DatePicker
            showTime={{ format: 'HH:mm' }}
            format="DD-MM-YYYY HH:mm"
            style={{ width: '100%' }}
          />
        </Form.Item>
        <Form.Item
          label="Maintenance Done Time"
          name="completedAt"
          dependencies={['startedAt']}
          rules={[
            { required: true, message: 'Required' },
            ({ getFieldValue }) =>
              notBefore(getFieldValue('startedAt'), 'Cannot be before the repair started'),
            notInFuture,
          ]}
        >
          <DatePicker
            showTime={{ format: 'HH:mm' }}
            format="DD-MM-YYYY HH:mm"
            style={{ width: '100%' }}
          />
        </Form.Item>
        <Form.Item label="Cost" name="cost">
          <InputNumber min={0} style={{ width: '100%' }} placeholder="Repair cost" />
        </Form.Item>
      </Form>
    </Modal>
  )
}
