import {
  Alert,
  App,
  Col,
  DatePicker,
  Form,
  Input,
  InputNumber,
  Row,
  Select,
  TimePicker,
} from 'antd'
import type { TableColumnsType } from 'antd'
import dayjs from 'dayjs'
import type { Dayjs } from 'dayjs'
import type { FC } from 'react'
import { useEffect } from 'react'
import { getErrorMessage } from '@/api/client'
import { DataTable } from '@/components/ui/DataTable'
import { FormDrawer } from '@/components/ui/FormDrawer'
import { FormSection } from '@/components/ui/FormSection'
import { deferMount } from '@/components/ui/deferMount'
import { savedLabels, usePagedLookup } from '@/hooks/usePagedLookup'
import { useEmployees } from '@/modules/hr/hooks/useEmployees'
import { useFinishedGoodLookup } from '@/modules/masters/hooks/useFinishedGoods'
import { useMachines } from '@/modules/masters/hooks/useMachines'
import { useMaterialGrades } from '@/modules/masters/hooks/useMaterialGrades'
import type { FurnaceHeat, FurnaceHeatReadings } from '@/types/production'
import { timeGap, usePouringStatus, useSaveFurnaceHeat } from '../hooks/useFurnaceLogs'

const TIME_FORMAT = 'HH:mm'
type TimeField = 'loadingTime' | 'heatingTime' | 'pouringTime'

type FormValues = Omit<FurnaceHeatReadings, TimeField> &
  Partial<Record<TimeField, Dayjs | null>> & {
    logDate: Dayjs
    furnaceId: string
    supervisorId?: string
    gradeId?: string
    preparedBy?: string
    reviewedBy?: string
  }

const toTime = (value?: string) => (value ? dayjs(`2000-01-01T${value}`) : undefined)

function toFormValues(heat: FurnaceHeat): FormValues {
  return {
    ...heat,
    logDate: dayjs(heat.logDate),
    loadingTime: toTime(heat.loadingTime),
    heatingTime: toTime(heat.heatingTime),
    pouringTime: toTime(heat.pouringTime),
  }
}

const searchFilter = (input: string, option?: { label?: string }) =>
  String(option?.label ?? '')
    .toLowerCase()
    .includes(input.toLowerCase())

const Num: FC<{ name: keyof FurnaceHeatReadings; label: string; step?: number }> = ({
  name,
  label,
  step = 0.01,
}) => (
  <Col xs={12} sm={8} md={4}>
    <Form.Item label={label} name={name}>
      <InputNumber style={{ width: '100%' }} step={step} placeholder="—" />
    </Form.Item>
  </Col>
)

type PouringRow = NonNullable<ReturnType<typeof usePouringStatus>['data']>[number]

const POURING_COLUMNS: TableColumnsType<PouringRow> = [
  { title: 'Job Card', dataIndex: 'jobCardNo', key: 'jobCardNo' },
  { title: 'Total', dataIndex: 'totalQty', key: 'totalQty', align: 'right' },
  { title: 'Already Poured', dataIndex: 'pouredQty', key: 'pouredQty', align: 'right' },
  { title: 'Pending', dataIndex: 'pendingQty', key: 'pendingQty', align: 'right' },
]

export interface FurnaceHeatDrawerProps {
  open: boolean
  /** The heat being edited; omit to add a new one. */
  heat?: FurnaceHeat
  onClose: () => void
}

const FurnaceHeatDrawerInner: FC<FurnaceHeatDrawerProps> = ({ open, heat, onClose }) => {
  const { message } = App.useApp()
  const [form] = Form.useForm<FormValues>()
  const { mutateAsync: saveHeat, isPending } = useSaveFurnaceHeat()

  const { data: furnaces, select: furnacesSelect } = usePagedLookup(useMachines, {
    saved: savedLabels([[heat?.furnaceId, heat?.furnaceName]]),
  })
  const { data: employees, select: employeesSelect } = usePagedLookup(useEmployees, {
    saved: savedLabels([
      [heat?.supervisorId, heat?.supervisorName],
      [heat?.preparedBy, heat?.preparedByName],
      [heat?.reviewedBy, heat?.reviewedByName],
    ]),
  })
  const { data: grades, select: gradesSelect } = usePagedLookup(useMaterialGrades, {
    saved: savedLabels([[heat?.gradeId, heat?.gradeName]]),
  })
  const { data: items, select: itemsSelect } = usePagedLookup(useFinishedGoodLookup, {
    saved: savedLabels([[heat?.itemId, heat?.itemName]]),
  })

  const itemId = Form.useWatch('itemId', form)
  const { data: pouringStatus } = usePouringStatus(itemId)

  const loading = Form.useWatch('loadingTime', form)?.format(TIME_FORMAT)
  const heating = Form.useWatch('heatingTime', form)?.format(TIME_FORMAT)
  const pouring = Form.useWatch('pouringTime', form)?.format(TIME_FORMAT)
  const gaps = [
    ['Loading → Heating', timeGap(loading, heating)],
    ['Heating → Pouring', timeGap(heating, pouring)],
    ['Loading → Pouring', timeGap(loading, pouring)],
  ]

  const furnaceOptions = furnaces.map(m => ({ label: `${m.code} — ${m.name}`, value: m.id }))
  const employeeOptions = employees.map(e => ({ label: e.fullName, value: e.id }))
  const gradeOptions = grades.map(g => ({ label: g.material_grade, value: String(g.id) }))
  const itemOptions = items.map(i => ({ label: `${i.code} — ${i.name}`, value: i.id }))

  useEffect(() => {
    if (!open) return
    if (heat) form.setFieldsValue(toFormValues(heat))
    else form.resetFields()
    // Keyed on the heat's id: the list re-maps its rows every render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, heat?.id])

  const handleClose = () => {
    form.resetFields()
    onClose()
  }

  const handleSubmit = async () => {
    const values = await form.validateFields()
    try {
      await saveHeat({
        existing: heat,
        input: {
          ...values,
          logDate: values.logDate.format('YYYY-MM-DD'),
          loadingTime: values.loadingTime?.format(TIME_FORMAT),
          heatingTime: values.heatingTime?.format(TIME_FORMAT),
          pouringTime: values.pouringTime?.format(TIME_FORMAT),
        },
      })
      message.success(heat ? 'Heat updated' : 'Heat added to the furnace log')
      handleClose()
    } catch (error) {
      message.error(getErrorMessage(error))
    }
  }

  const employeeSelect = (
    <Select
      allowClear
      showSearch
      placeholder="Select employee"
      {...employeesSelect}
      options={employeeOptions}
      filterOption={searchFilter}
    />
  )

  return (
    <FormDrawer
      title={heat ? `Edit Heat #${heat.srNo}` : 'Add Heat'}
      open={open}
      width={820}
      onClose={handleClose}
      onSubmit={handleSubmit}
      submitting={isPending}
      submitText={heat ? 'Save Heat' : 'Add Heat'}
    >
      <Form form={form} layout="vertical" initialValues={{ logDate: dayjs() }}>
        <FormSection title="Sheet">
          <Row gutter={16}>
            {/* Date + furnace pick the day's sheet the heat sits on, so they are
                fixed once the heat exists. */}
            <Col xs={24} sm={12}>
              <Form.Item
                label="Date"
                name="logDate"
                rules={[{ required: true, message: 'Date is required' }]}
              >
                <DatePicker style={{ width: '100%' }} disabled={!!heat} />
              </Form.Item>
            </Col>
            <Col xs={24} sm={12}>
              <Form.Item
                label="Furnace"
                name="furnaceId"
                rules={[{ required: true, message: 'Furnace is required' }]}
              >
                <Select
                  showSearch
                  placeholder="Select furnace"
                  disabled={!!heat}
                  {...furnacesSelect}
                  options={furnaceOptions}
                  filterOption={searchFilter}
                />
              </Form.Item>
            </Col>
            <Col xs={24} sm={12}>
              <Form.Item label="Supervisor" name="supervisorId">
                {employeeSelect}
              </Form.Item>
            </Col>
            <Col xs={24} sm={12}>
              <Form.Item label="Grade" name="gradeId">
                <Select
                  allowClear
                  showSearch
                  placeholder="Select grade"
                  {...gradesSelect}
                  options={gradeOptions}
                  filterOption={searchFilter}
                />
              </Form.Item>
            </Col>
            <Col xs={24} sm={12}>
              <Form.Item label="Prepared By" name="preparedBy">
                {employeeSelect}
              </Form.Item>
            </Col>
            <Col xs={24} sm={12}>
              <Form.Item label="Reviewed By" name="reviewedBy">
                {employeeSelect}
              </Form.Item>
            </Col>
          </Row>
        </FormSection>

        <FormSection title="Heat">
          <Row gutter={16}>
            <Col xs={24} sm={14}>
              <Form.Item label="Item Name / No." name="itemId">
                <Select
                  allowClear
                  showSearch
                  placeholder="Select item"
                  {...itemsSelect}
                  options={itemOptions}
                  filterOption={searchFilter}
                />
              </Form.Item>
            </Col>
            <Col xs={24} sm={10}>
              <Form.Item label="Heat Code" name="heatCode">
                <Input maxLength={100} placeholder="Heat code" />
              </Form.Item>
            </Col>
          </Row>
        </FormSection>

        <FormSection title="Melting Quantity, %">
          <Row gutter={16}>
            <Num name="meltingScrapPct" label="Scrap" />
            <Num name="meltingFoundryReturnPct" label="Foundry Return" />
            <Num name="meltingMsKg" label="MS (kg)" />
            <Num name="meltingC" label="C" />
            <Num name="meltingSi" label="Si" />
            <Num name="meltingMn" label="Mn" />
            <Num name="furnaceTemp" label="Furnace Temp °C" step={1} />
          </Row>
        </FormSection>

        <FormSection title="CE Meter">
          <Row gutter={16}>
            <Num name="ceMeter" label="CE" />
            <Num name="ceC" label="C" />
            <Num name="ceSi" label="Si" />
            <Num name="ceH" label="H" />
          </Row>
        </FormSection>

        <FormSection title="Moulding & Timings">
          {itemId &&
            pouringStatus &&
            (pouringStatus.length ? (
              <DataTable
                title={() => 'Pending at Pouring for this item'}
                columns={POURING_COLUMNS}
                dataSource={pouringStatus}
                rowKey="jobCardId"
                pagination={false}
                size="small"
                style={{ marginBottom: 16 }}
              />
            ) : (
              <Alert
                type="warning"
                showIcon
                style={{ marginBottom: 16 }}
                message="No in-progress job card has qty pending at Pouring for this item"
              />
            ))}
          <Row gutter={16}>
            <Col xs={24} sm={12}>
              <Form.Item label="Mould Box Nos." name="mouldBoxNos">
                <Input maxLength={150} placeholder="e.g. 12, 13, 14" />
              </Form.Item>
            </Col>
            <Col xs={24} sm={12}>
              <Form.Item label="Remarks" name="remarks">
                <Input maxLength={255} />
              </Form.Item>
            </Col>
            <Col xs={8}>
              <Form.Item label="Loading Time" name="loadingTime">
                <TimePicker format={TIME_FORMAT} needConfirm={false} style={{ width: '100%' }} />
              </Form.Item>
            </Col>
            <Col xs={8}>
              <Form.Item label="Heating Time" name="heatingTime">
                <TimePicker format={TIME_FORMAT} needConfirm={false} style={{ width: '100%' }} />
              </Form.Item>
            </Col>
            <Col xs={8}>
              <Form.Item label="Pouring Time" name="pouringTime">
                <TimePicker format={TIME_FORMAT} needConfirm={false} style={{ width: '100%' }} />
              </Form.Item>
            </Col>
            {/* Worked out here, not stored: ERP-BE keeps only the three clock times. */}
            {gaps.map(([label, gap]) => (
              <Col xs={8} key={label}>
                <Form.Item label={label}>
                  <Input value={gap ?? ''} placeholder="—" readOnly disabled />
                </Form.Item>
              </Col>
            ))}
          </Row>
        </FormSection>
      </Form>
    </FormDrawer>
  )
}

export const FurnaceHeatDrawer = deferMount(FurnaceHeatDrawerInner)
