import { Tag } from 'antd'
import type { FC } from 'react'
import { SimpleMasterList } from '@/components/erp/SimpleMasterList'
import { Drawer } from '@/components/ui/Drawer'
import { FormField } from '@/components/ui/FormField'
import { StatusBadge } from '@/components/ui/StatusBadge'
import { useFinishedGood } from '@/modules/masters/hooks/useFinishedGoods'
import { useRawMaterial } from '@/modules/masters/hooks/useRawMaterials'
import type { InspectionParamType, InspectionParameter } from '@/types/production'
import { MASTER_STATUS_OPTIONS } from '../constants'
import {
  PARAM_TYPE_TO_API,
  useCreateInspectionParameter,
  useDeleteInspectionParameter,
  useInspectionParameters,
  useUpdateInspectionParameter,
} from '../hooks/useInspectionParameters'
import { useItemProcessRoute } from '../hooks/useItemProcessRoute'
import { deferMount } from '@/components/ui/deferMount'

const PARAM_TYPE_OPTIONS: { label: string; value: InspectionParamType }[] = [
  { label: 'Product', value: 'product' },
  { label: 'Process', value: 'process' },
]

const FREQ_UNIT_OPTIONS = [
  { label: 'Hrs', value: 'Hrs' },
  { label: 'Lot', value: 'Lot' },
]

const CONTROL_METHOD_OPTIONS = ['IPR', 'FIR', 'IIR'].map(v => ({ label: v, value: v }))

export interface InspectionParametersDrawerProps {
  open: boolean
  onClose: () => void
  itemId?: string
  /** Raw materials are inspected on receipt, not on a process route: the drawer
   *  then drops the Process picker and pins the control method to IIR. */
  rawMaterial?: boolean
}

const InspectionParametersDrawerInner: FC<InspectionParametersDrawerProps> = ({
  open,
  onClose,
  itemId,
  rawMaterial = false,
}) => {
  // The one item, for the title — ERP-BE scopes each endpoint to its item type.
  const { data: finishedGood } = useFinishedGood(rawMaterial ? undefined : itemId)
  const { data: rawMaterialItem } = useRawMaterial(rawMaterial ? itemId : undefined)
  const item = rawMaterial ? rawMaterialItem : finishedGood
  const { data: parameters = [], isLoading } = useInspectionParameters(itemId)
  const { data: routeSteps } = useItemProcessRoute(rawMaterial ? undefined : itemId)
  const { mutateAsync: createParameter } = useCreateInspectionParameter(itemId)
  const { mutateAsync: updateParameter } = useUpdateInspectionParameter(itemId)
  const { mutateAsync: deleteParameter } = useDeleteInspectionParameter(itemId)

  // Only the processes actually on this item's process route are inspectable,
  // so the picker is scoped to the route rather than the whole process master.
  const processOptions = routeSteps.map(step => ({
    label: step.processName,
    value: step.processId,
  }))

  return (
    <Drawer
      title={item ? `Inspection Parameters — ${item.code} · ${item.name}` : 'Inspection Parameters'}
      open={open}
      onClose={onClose}
      width={900}
    >
      <SimpleMasterList<InspectionParameter>
        moduleKey="inspection-parameters"
        embedded
        breadcrumbLabel="Inspection Parameter"
        totalLabel="parameters"
        addButtonLabel="Add Parameter"
        modalWidth={680}
        data={parameters}
        loading={isLoading}
        columns={[
          { title: 'Parameter', dataIndex: 'parameter', key: 'parameter' },
          { title: 'Specification', dataIndex: 'specification', key: 'specification' },
          ...(rawMaterial
            ? []
            : [{ title: 'Process', dataIndex: 'processName', key: 'processName', width: 140 }]),
          {
            title: 'Type',
            dataIndex: 'paramType',
            key: 'paramType',
            width: 90,
            render: (type: InspectionParamType) => (
              <Tag>{type === 'product' ? 'Product' : 'Process'}</Tag>
            ),
          },
          {
            title: 'Min / Max',
            key: 'minMax',
            width: 110,
            render: (_, record) =>
              record.min != null || record.max != null
                ? `${record.min ?? '—'} / ${record.max ?? '—'}`
                : '—',
          },
          {
            title: 'Instrument',
            dataIndex: 'instrument',
            key: 'instrument',
            width: 140,
            render: value => value || '—',
          },
          {
            title: 'Status',
            dataIndex: 'status',
            key: 'status',
            width: 100,
            render: status => <StatusBadge status={status} />,
          },
        ]}
        renderFields={() => (
          <>
            <div className="erp-form-grid">
              {!rawMaterial && (
                <FormField
                  label="Process"
                  name="processId"
                  fieldType="select"
                  options={processOptions}
                  rules={[{ required: true, message: 'Process is required' }]}
                />
              )}
              <FormField
                label="Type"
                name="paramType"
                fieldType="select"
                options={PARAM_TYPE_OPTIONS}
                initialValue="product"
                rules={[{ required: true, message: 'Type is required' }]}
              />
              <FormField
                label="Parameter"
                name="parameter"
                rules={[{ required: true, message: 'Parameter is required' }]}
              />
              <FormField
                label="Specification"
                name="specification"
                rules={[{ required: true, message: 'Specification is required' }]}
              />
              <FormField label="Min" name="min" fieldType="number" />
              <FormField label="Max" name="max" fieldType="number" />
              <FormField label="Machine / Tool" name="machineTool" />
              <FormField label="Instrument" name="instrument" />
              <FormField label="Characteristic Class" name="charClass" />
              <FormField label="Size" name="size" />
              <FormField label="Frequency" name="frequency" fieldType="number" />
              <FormField
                label="Frequency Unit"
                name="freqUnit"
                fieldType="select"
                options={FREQ_UNIT_OPTIONS}
              />
              <FormField
                label="Control Method"
                name="controlMethod"
                fieldType="select"
                options={CONTROL_METHOD_OPTIONS}
                disabled={rawMaterial}
                initialValue={rawMaterial ? 'IIR' : undefined}
                rules={[{ required: true, message: 'Control method is required' }]}
              />
              <FormField
                label="Status"
                name="status"
                fieldType="select"
                options={MASTER_STATUS_OPTIONS}
                initialValue="active"
              />
            </div>
            <FormField label="Reaction Plan" name="reactionPlan" fieldType="textarea" />
          </>
        )}
        onSubmit={async (values, editing) => {
          const payload = {
            ...(rawMaterial ? {} : { process_id: Number(values.processId) }),
            param_type: PARAM_TYPE_TO_API[values.paramType as InspectionParamType],
            parameter: values.parameter as string,
            specification: values.specification as string,
            min: values.min as number | undefined,
            max: values.max as number | undefined,
            machine_tool: values.machineTool as string | undefined,
            instrument: values.instrument as string | undefined,
            char_class: values.charClass as string | undefined,
            size: values.size as string | undefined,
            frequency: values.frequency as number | undefined,
            freq_unit: values.freqUnit as 'Hrs' | 'Lot' | undefined,
            reaction_plan: values.reactionPlan as string | undefined,
            control_method: values.controlMethod as string | undefined,
            status: values.status === 'inactive' ? 0 : 1,
          }
          if (editing) {
            await updateParameter({ id: editing.id, payload })
          } else {
            await createParameter(payload)
          }
        }}
        onDelete={async record => {
          await deleteParameter(record.id)
        }}
      />
    </Drawer>
  )
}

export const InspectionParametersDrawer = deferMount(InspectionParametersDrawerInner)
