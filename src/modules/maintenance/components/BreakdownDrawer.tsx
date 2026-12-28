import { Alert, App, DatePicker, Form, Input, InputNumber, Select } from 'antd'
import dayjs from 'dayjs'
import type { Dayjs } from 'dayjs'
import type { FC } from 'react'
import { useEffect } from 'react'
import { getErrorMessage } from '@/api/client'
import { FormDrawer } from '@/components/ui/FormDrawer'
import { deferMount } from '@/components/ui/deferMount'
import { savedLabels, usePagedLookup } from '@/hooks/usePagedLookup'
import { useEmployees } from '@/modules/hr/hooks/useEmployees'
import { useMachines } from '@/modules/masters/hooks/useMachines'
import { useFurnaceHeatCount } from '@/modules/production/hooks/useFurnaceLogs'
import type { MaintenanceLog } from '@/types/maintenance'
import { formatDateTime } from '@/utils/date'
import { useReportBreakdown, useUpdateMaintenanceLog } from '../hooks/useMaintenance'
import { notInFuture } from './repairTimeRules'
import { searchFilter } from './searchFilter'

interface FormValues {
  machineId: string
  reportedAt: Dayjs
  performedBy?: string
  description: string
  cost?: number
}

export interface BreakdownDrawerProps {
  open: boolean
  /** The log being edited; omit to report a new breakdown. */
  log?: MaintenanceLog
  onClose: () => void
}

const BreakdownDrawerInner: FC<BreakdownDrawerProps> = ({ open, log, onClose }) => {
  const { message } = App.useApp()
  const [form] = Form.useForm<FormValues>()
  const { mutateAsync: report, isPending: reporting } = useReportBreakdown()
  const { mutateAsync: update, isPending: updating } = useUpdateMaintenanceLog()

  const { data: machines, select: machinesSelect } = usePagedLookup(useMachines, {
    saved: savedLabels([[log?.machineId, log?.machineName]]),
  })
  const { data: employees, select: employeesSelect } = usePagedLookup(useEmployees, {
    saved: savedLabels([[log?.performedBy, log?.performedByName]]),
  })
  // Heats this machine has run on the furnace log, so whoever logs the
  // breakdown sees how hard the furnace has worked since its last service.
  // Machines that never appear on the furnace log have no heats — nothing shown.
  const machineId = Form.useWatch('machineId', form)
  const { data: heatCount } = useFurnaceHeatCount(machineId)

  useEffect(() => {
    if (!open) return
    if (log)
      form.setFieldsValue({
        machineId: log.machineId,
        reportedAt: log.reportedAt ? dayjs(log.reportedAt) : undefined,
        performedBy: log.performedBy,
        description: log.description,
        cost: log.cost,
      })
    else form.resetFields()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, log?.id])

  const handleClose = () => {
    form.resetFields()
    onClose()
  }

  const handleSubmit = async () => {
    const values = await form.validateFields()
    const performedBy = values.performedBy ? Number(values.performedBy) : null
    try {
      if (log) {
        await update({
          id: log.id,
          payload: {
            description: values.description,
            performed_by: performedBy,
            cost: values.cost ?? null,
          },
        })
        message.success('Breakdown updated')
      } else {
        await report({
          machine_id: Number(values.machineId),
          // ERP-BE runs in UTC; an ISO string keeps the local time the user picked.
          reported_at: values.reportedAt.toISOString(),
          performed_by: performedBy,
          description: values.description,
        })
        message.success('Breakdown reported')
      }
      handleClose()
    } catch (error) {
      message.error(getErrorMessage(error))
    }
  }

  return (
    <FormDrawer
      title={log ? 'Edit Breakdown' : 'Report Breakdown'}
      open={open}
      width={560}
      onClose={handleClose}
      onSubmit={handleSubmit}
      submitting={reporting || updating}
      submitText={log ? 'Save' : 'Report Breakdown'}
    >
      <Form form={form} layout="vertical" initialValues={{ reportedAt: dayjs() }}>
        {/* ERP-BE does not let machine or breakdown time change after reporting. */}
        <Form.Item
          label="Machine"
          name="machineId"
          rules={[{ required: true, message: 'Machine is required' }]}
        >
          <Select
            showSearch
            placeholder="Select machine"
            disabled={!!log}
            {...machinesSelect}
            options={machines.map(m => ({ label: `${m.code} — ${m.name}`, value: m.id }))}
            filterOption={searchFilter}
          />
        </Form.Item>
        {!!heatCount?.lifetimeTotal && (
          <Alert
            type="info"
            showIcon
            style={{ marginBottom: 16 }}
            message={`Heats since last maintenance: ${heatCount.heatsSinceMaintenance}`}
            description={`Last maintenance: ${
              heatCount.lastMaintenanceAt ? formatDateTime(heatCount.lastMaintenanceAt) : 'Never'
            } · Lifetime heats: ${heatCount.lifetimeTotal}`}
          />
        )}
        <Form.Item
          label="Date & Time of Breakdown"
          name="reportedAt"
          rules={[
            { required: true, message: 'Breakdown time is required' },
            // Fixed once reported, and the repair can't start before it.
            ...(log ? [] : [notInFuture]),
          ]}
        >
          <DatePicker
            showTime={{ format: 'HH:mm' }}
            format="DD-MM-YYYY HH:mm"
            style={{ width: '100%' }}
            disabled={!!log}
            disabledDate={date => date.isAfter(dayjs(), 'day')}
          />
        </Form.Item>
        <Form.Item
          label="Details of Breakdown"
          name="description"
          rules={[{ required: true, message: 'Describe the breakdown' }]}
        >
          <Input.TextArea rows={4} placeholder="What failed, symptoms observed…" />
        </Form.Item>
        <Form.Item label="Maintenance Done By" name="performedBy">
          <Select
            allowClear
            showSearch
            placeholder="Select employee"
            {...employeesSelect}
            options={employees.map(e => ({ label: e.fullName, value: e.id }))}
            filterOption={searchFilter}
          />
        </Form.Item>
        {log && (
          <Form.Item label="Cost" name="cost">
            <InputNumber min={0} style={{ width: '100%' }} placeholder="Repair cost" />
          </Form.Item>
        )}
      </Form>
    </FormDrawer>
  )
}

export const BreakdownDrawer = deferMount(BreakdownDrawerInner)
