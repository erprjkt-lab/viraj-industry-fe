import type { FC } from 'react'
import { useState } from 'react'
import { savedLabels, usePagedLookup } from '@/hooks/usePagedLookup'
import { useServerPagination } from '@/hooks/useServerPagination'
import { SimpleMasterList } from '@/components/erp/SimpleMasterList'
import { FormField } from '@/components/ui/FormField'
import type { Designation } from '@/types/hr'
import { useDepartments } from '../hooks/useDepartments'
import {
  useCreateDesignation,
  useDeleteDesignation,
  useDesignations,
  useUpdateDesignation,
} from '../hooks/useDesignations'

export const DesignationList: FC = () => {
  const [search, setSearch] = useState('')
  const { page, pageSize, paginationProps } = useServerPagination(20, search)
  const {
    data: designations = [],
    meta,
    isLoading,
  } = useDesignations(page, pageSize, { search: search || undefined })
  // Searched and widened with "Load more" on ERP-BE; the row being edited is on
  // this page, so its department's name is known even past the first page.
  const { data: departments, select: departmentsSelect } = usePagedLookup(useDepartments, {
    saved: savedLabels(designations.map(d => [d.departmentId, d.departmentName])),
  })
  const { mutateAsync: createDesignation } = useCreateDesignation()
  const { mutateAsync: updateDesignation } = useUpdateDesignation()
  const { mutateAsync: deleteDesignation } = useDeleteDesignation()

  const departmentOptions = departments.map(d => ({ label: d.name, value: d.id }))

  return (
    <SimpleMasterList<Designation>
      title="Designations"
      breadcrumbParent={{ label: 'HR', href: '/hr' }}
      breadcrumbLabel="Designation"
      totalLabel="designations"
      addButtonLabel="Add Designation"
      data={designations}
      pagination={paginationProps(meta?.total)}
      onSearch={setSearch}
      searchPlaceholder="Search by designation name..."
      loading={isLoading}
      columns={[
        { title: 'Title', dataIndex: 'title', key: 'title' },
        { title: 'Department', dataIndex: 'departmentName', key: 'department' },
      ]}
      getInitialValues={record => ({ title: record.title, departmentId: record.departmentId })}
      renderFields={() => (
        <>
          <FormField
            label="Designation Title"
            name="title"
            rules={[{ required: true, message: 'Title is required' }]}
          />
          <FormField
            label="Department"
            name="departmentId"
            fieldType="select"
            {...departmentsSelect}
            options={departmentOptions}
            rules={[{ required: true, message: 'Department is required' }]}
          />
        </>
      )}
      onSubmit={async (values, editing) => {
        const name = values.title as string
        const departmentId = (values.departmentId as string | undefined) ?? null
        if (editing) {
          await updateDesignation({ id: Number(editing.id), payload: { name }, departmentId })
        } else {
          await createDesignation({ payload: { name }, departmentId })
        }
      }}
      onDelete={async record => {
        await deleteDesignation(Number(record.id))
      }}
    />
  )
}
