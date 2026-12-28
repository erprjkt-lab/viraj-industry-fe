import { App, DatePicker, Form } from 'antd'
import dayjs from 'dayjs'
import type { Dayjs } from 'dayjs'
import type { FC } from 'react'
import { useEffect } from 'react'
import { getErrorMessage } from '@/api/client'
import { Modal } from '@/components/ui/Modal'
import type { MaintenanceLog } from '@/types/maintenance'
import { formatDateTime } from '@/utils/date'
import { useStartMaintenanceLog } from '../hooks/useMaintenance'
import { notBefore, notInFuture } from './repairTimeRules'

export interface StartRepairModalProps {
  log?: MaintenanceLog
  onClose: () => void
}

/** Starts a repair at the time it really began, which may be before it is entered. */
export const StartRepairModal: FC<StartRepairModalProps> = ({ log, onClose }) => {
  const { message } = App.useApp()
  const [form] = Form.useForm<{ startedAt: Dayjs }>()
  const { mutateAsync: start, isPending } = useStartMaintenanceLog()

  useEffect(() => {
    if (log) form.setFieldsValue({ startedAt: dayjs() })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [log?.id])

  const handleOk = async () => {
    if (!log) return
    // The form shows its own errors, so a failed check just stops here.
    const values = await form.validateFields().catch(() => undefined)
    if (!values) return
    try {
      await start({ id: log.id, payload: { started_at: values.startedAt.toISOString() } })
      message.success('Repair started')
      onClose()
    } catch (error) {
      message.error(getErrorMessage(error))
    }
  }

  return (
    <Modal
      title={`Start repair — ${log?.machineName ?? ''}`}
      open={!!log}
      onOk={handleOk}
      onCancel={onClose}
      okText="Start Repair"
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
      </Form>
    </Modal>
  )
}
