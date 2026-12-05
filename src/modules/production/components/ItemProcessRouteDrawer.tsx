import { HolderOutlined, MinusCircleOutlined, PlusOutlined } from '@ant-design/icons'
import { DndContext, PointerSensor, useSensor, useSensors } from '@dnd-kit/core'
import type { DragEndEvent } from '@dnd-kit/core'
import { SortableContext, useSortable, verticalListSortingStrategy } from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import { Alert, App, Button, Col, Form, Row, Skeleton, Typography } from 'antd'
import type { FC } from 'react'
import { useEffect } from 'react'
import { useModulePermission } from '@/store/permissionStore'
import { getErrorMessage } from '@/api/client'
import { Drawer } from '@/components/ui/Drawer'
import { FormField } from '@/components/ui/FormField'
import { FormSection } from '@/components/ui/FormSection'
import { useFinishedGood } from '@/modules/masters/hooks/useFinishedGoods'
import { useDefineItemProcessRoute, useItemProcessRoute } from '../hooks/useItemProcessRoute'
import { useProcesses } from '../hooks/useProcesses'
import { deferMount } from '@/components/ui/deferMount'
import { savedLabels, usePagedLookup } from '@/hooks/usePagedLookup'
import type { LookupSelectProps } from '@/hooks/usePagedLookup'

interface StepFormValue {
  processId?: string
  cycleTimeSeconds?: number
  isOptional?: boolean
}

interface SortableStepRowProps {
  id: number
  index: number
  fieldName: number
  processOptions: { label: string; value: string }[]
  /** Search, "Load more" and pick memory for the dropdown fed by processOptions. */
  processesSelect?: LookupSelectProps
  onRemove: () => void
}

// Drag identity uses Form.List's `field.key`, not `field.name` — `key` stays
// attached to the same logical row across reorders while `name` is just the
// row's current position, which would make dnd-kit's ids shift mid-drag.
const SortableStepRow: FC<SortableStepRowProps> = ({
  id,
  index,
  fieldName,
  processOptions,
  processesSelect,
  onRemove,
}) => {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id,
  })

  return (
    <Row
      ref={setNodeRef}
      gutter={12}
      align="middle"
      style={{
        marginBottom: 8,
        transform: CSS.Transform.toString(transform),
        transition,
        zIndex: isDragging ? 1 : undefined,
        position: 'relative',
        background: isDragging ? '#FAFAF7' : undefined,
      }}
    >
      <Col flex="0 0 32px" style={{ textAlign: 'center', color: 'rgba(0,0,0,0.45)' }}>
        {index + 1}
      </Col>
      <Col
        flex="0 0 28px"
        style={{ textAlign: 'center', color: 'rgba(0,0,0,0.45)', cursor: 'grab' }}
        {...attributes}
        {...listeners}
      >
        <HolderOutlined />
      </Col>
      <Col flex="1 1 260px">
        <FormField
          name={[fieldName, 'processId']}
          fieldType="select"
          placeholder="Select process"
          {...processesSelect}
          options={processOptions}
          rules={[{ required: true, message: 'Process is required' }]}
          style={{ marginBottom: 0 }}
        />
      </Col>
      <Col flex="0 0 160px">
        <FormField
          name={[fieldName, 'cycleTimeSeconds']}
          fieldType="number"
          placeholder="Seconds"
          style={{ marginBottom: 0 }}
        />
      </Col>
      <Col flex="0 0 40px">
        <Button icon={<MinusCircleOutlined />} size="small" danger onClick={onRemove} />
      </Col>
    </Row>
  )
}

export interface ItemProcessRouteDrawerProps {
  open: boolean
  onClose: () => void
  itemId?: string
}

const ItemProcessRouteDrawerInner: FC<ItemProcessRouteDrawerProps> = ({
  open,
  onClose,
  itemId,
}) => {
  const { message } = App.useApp()
  // ERP-BE saves a route for either `write item-process-routes` or
  // `write item-bom` (ItemProcessRouteController), so either one shows Save.
  const { canWrite: canWriteBom } = useModulePermission('item-bom')
  const { canWrite: canWriteRoutes } = useModulePermission('item-process-routes')
  const canSave = canWriteBom || canWriteRoutes
  const [form] = Form.useForm<{ steps: StepFormValue[] }>()
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 6 } }))

  const { data: finishedGood } = useFinishedGood(itemId)
  const { data: steps, isLoading, error } = useItemProcessRoute(itemId)
  const { data: processes, select: processesSelect } = usePagedLookup(useProcesses, {
    saved: savedLabels(steps.map(step => [step.processId, step.processName])),
  })
  const { mutateAsync: defineRoute, isPending: saving } = useDefineItemProcessRoute(itemId)

  const processOptions = processes.map(p => ({ label: p.processName, value: p.id }))

  useEffect(() => {
    if (!open) return
    if (steps.length > 0) {
      form.setFieldsValue({
        steps: steps.map(step => ({
          processId: step.processId,
          cycleTimeSeconds: step.cycleTimeSeconds,
          isOptional: step.isOptional,
        })),
      })
    } else {
      form.resetFields()
    }
    // steps is a freshly-mapped array every render (useItemProcessRoute maps
    // the query result each call) — depend on itemId + length instead so
    // this doesn't stomp in-progress edits on every keystroke.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, itemId, steps.length])

  const handleClose = () => {
    form.resetFields()
    onClose()
  }

  const handleSubmit = async () => {
    const values = await form.validateFields()
    const stepValues = values.steps ?? []
    if (stepValues.length === 0) {
      message.error('Add at least one step before saving')
      return
    }

    try {
      await defineRoute(
        stepValues.map(step => ({
          process_id: Number(step.processId),
          cycle_time_seconds: step.cycleTimeSeconds ?? null,
          is_optional: step.isOptional ?? false,
        })),
      )
      message.success('Item process route saved successfully')
      handleClose()
    } catch (error) {
      message.error(getErrorMessage(error))
    }
  }

  return (
    <Drawer
      title={
        finishedGood
          ? `Item Process Route — ${finishedGood.code} · ${finishedGood.name}`
          : 'Item Process Route'
      }
      open={open}
      onClose={handleClose}
      width={900}
      footer={
        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
          <Button onClick={handleClose}>Cancel</Button>
          {canSave && (
            <Button type="primary" loading={saving} onClick={handleSubmit}>
              Save Route
            </Button>
          )}
        </div>
      }
    >
      <Form form={form} layout="vertical">
        <FormSection
          title="Process Steps"
          description="Drag a row by its handle to reorder. Saving replaces this item's active route — the previous one is kept as history."
        >
          {error && (
            <Alert
              type="warning"
              showIcon
              message="Could not load this item's saved route"
              description={getErrorMessage(error)}
              style={{ marginBottom: 12 }}
            />
          )}
          {isLoading ? (
            <Skeleton active paragraph={{ rows: 3 }} />
          ) : (
            <Form.List name="steps">
              {(fields, { add, remove, move }) => {
                const ids = fields.map(field => field.key)

                const handleDragEnd = ({ active, over }: DragEndEvent) => {
                  if (!over || active.id === over.id) return
                  const oldIndex = ids.indexOf(Number(active.id))
                  const newIndex = ids.indexOf(Number(over.id))
                  if (oldIndex !== -1 && newIndex !== -1) move(oldIndex, newIndex)
                }

                return (
                  <>
                    {fields.length > 0 && (
                      <Row gutter={12} style={{ marginBottom: 4 }}>
                        <Col flex="0 0 32px" />
                        <Col flex="0 0 28px" />
                        <Col flex="1 1 260px">
                          <Typography.Text type="secondary" style={{ fontSize: 12 }}>
                            Process
                          </Typography.Text>
                        </Col>
                        <Col flex="0 0 160px">
                          <Typography.Text type="secondary" style={{ fontSize: 12 }}>
                            Cycle Time (sec)
                          </Typography.Text>
                        </Col>
                        <Col flex="0 0 40px" />
                      </Row>
                    )}
                    <DndContext sensors={sensors} onDragEnd={handleDragEnd}>
                      <SortableContext items={ids} strategy={verticalListSortingStrategy}>
                        {fields.map((field, index) => (
                          <SortableStepRow
                            key={field.key}
                            id={field.key}
                            index={index}
                            fieldName={field.name}
                            processOptions={processOptions}
                            processesSelect={processesSelect}
                            onRemove={() => remove(field.name)}
                          />
                        ))}
                      </SortableContext>
                    </DndContext>
                    <Button type="dashed" icon={<PlusOutlined />} onClick={() => add()}>
                      Add Step
                    </Button>
                  </>
                )
              }}
            </Form.List>
          )}
        </FormSection>
      </Form>
    </Drawer>
  )
}

export const ItemProcessRouteDrawer = deferMount(ItemProcessRouteDrawerInner)
