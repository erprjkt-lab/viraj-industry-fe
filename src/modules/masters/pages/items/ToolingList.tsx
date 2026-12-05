import type { FC } from 'react'
import { useState } from 'react'
import { SimpleMasterList } from '@/components/erp/SimpleMasterList'
import { FormField } from '@/components/ui/FormField'
import { useServerPagination } from '@/hooks/useServerPagination'
import type { DieBlock } from '@/types/masters'
import { MASTER_STATUS_OPTIONS } from '../../constants'
import { dieBlockHooks, fixtureHooks } from '../../hooks/useTooling'
import type { ToolingInput } from '../../hooks/useTooling'

interface ToolingListProps {
  title: string
  label: string
  hooks: typeof fixtureHooks
  /** Dies/Blocks also carry a free-text type. */
  withType?: boolean
}

/** Fixture and Die/Block masters, stored on ERP-BE and paged from it. */
const ToolingList: FC<ToolingListProps> = ({ title, label, hooks, withType = false }) => {
  const [search, setSearch] = useState('')
  const { page, pageSize, paginationProps } = useServerPagination(20, search)
  const { data, meta, isLoading } = hooks.useList(page, pageSize, search || undefined)
  const { mutateAsync: create } = hooks.useCreate()
  const { mutateAsync: update } = hooks.useUpdate()
  const { mutateAsync: remove } = hooks.useDelete()

  return (
    <SimpleMasterList<DieBlock>
      title={title}
      breadcrumbParent={{ label: 'Items', href: '/masters/items' }}
      breadcrumbLabel={label}
      totalLabel={title.toLowerCase()}
      addButtonLabel={`Add ${label}`}
      data={data}
      loading={isLoading}
      pagination={paginationProps(meta?.total)}
      onSearch={setSearch}
      searchPlaceholder="Search by code or name..."
      columns={[
        { title: 'Code', dataIndex: 'code', key: 'code', width: 130 },
        { title: 'Name', dataIndex: 'name', key: 'name' },
        ...(withType ? [{ title: 'Type', dataIndex: 'type', key: 'type', width: 160 }] : []),
        { title: 'Description', dataIndex: 'description', key: 'description' },
        {
          title: 'Status',
          dataIndex: 'status',
          key: 'status',
          width: 110,
          render: (status: string) => (status === 'inactive' ? 'Inactive' : 'Active'),
        },
      ]}
      renderFields={() => (
        <>
          <FormField
            label="Code"
            name="code"
            rules={[{ required: true, message: 'Code is required' }]}
          />
          <FormField
            label="Name"
            name="name"
            rules={[{ required: true, message: 'Name is required' }]}
          />
          {withType && <FormField label="Type" name="type" />}
          <FormField label="Description" name="description" fieldType="textarea" />
          <FormField
            label="Status"
            name="status"
            fieldType="select"
            options={MASTER_STATUS_OPTIONS}
            initialValue="active"
          />
        </>
      )}
      onSubmit={async (values, editing) => {
        const payload = values as unknown as ToolingInput
        if (editing) {
          await update({ id: editing.id, payload })
        } else {
          await create(payload)
        }
      }}
      onDelete={async record => {
        await remove(record.id)
      }}
    />
  )
}

export const FixtureList: FC = () => (
  <ToolingList title="Fixtures" label="Fixture" hooks={fixtureHooks} />
)

export const DieBlockList: FC = () => (
  <ToolingList title="Dies / Blocks" label="Die / Block" hooks={dieBlockHooks} withType />
)
