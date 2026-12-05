import { Skeleton } from 'antd'
import type { FC } from 'react'
import { useState } from 'react'
import { SimpleMasterList } from '@/components/erp/SimpleMasterList'
import { useServerPagination } from '@/hooks/useServerPagination'
import { savedLabels, usePagedLookup } from '@/hooks/usePagedLookup'
import { FormField } from '@/components/ui/FormField'
import type { PackingMaterial } from '@/types/masters'
import { useItemCategories } from '../../hooks/useItemCategories'
import {
  useCreatePackingMaterial,
  useDeletePackingMaterial,
  usePackingMaterials,
  useUpdatePackingMaterial,
} from '../../hooks/usePackingMaterials'
import { useUoms } from '../../hooks/useUoms'

export const PackingMaterialList: FC = () => {
  const [search, setSearch] = useState('')
  const { page, pageSize, paginationProps } = useServerPagination(20, search)
  const {
    data: packingMaterials = [],
    meta,
    isLoading,
  } = usePackingMaterials(page, pageSize, search || undefined)
  const { mutateAsync: createPackingMaterial } = useCreatePackingMaterial()
  const { mutateAsync: updatePackingMaterial } = useUpdatePackingMaterial()
  const { mutateAsync: deletePackingMaterial } = useDeletePackingMaterial()
  // The form's dropdown lists load the first time the drawer opens, not with
  // the page: most visits only read the table.
  const [formOpened, setFormOpened] = useState(false)
  // Searched and widened with "Load more" on ERP-BE; the row being edited is on
  // this page, so its category's name is known even past the first page.
  const {
    data: categories,
    select: categoriesSelect,
    isLoading: loadingCategories,
  } = usePagedLookup(useItemCategories, {
    enabled: formOpened,
    saved: savedLabels(packingMaterials.map(r => [r.categoryId, r.category])),
  })
  const { data: uoms = [], isLoading: loadingUoms } = useUoms(1, 200, { enabled: formOpened })
  const lookupsLoading = loadingCategories || loadingUoms

  const categoryOptions = categories.map(c => ({ label: c.name, value: String(c.id) }))
  const uomOptions = uoms.map(u => ({ label: u.name, value: String(u.id) }))

  return (
    <SimpleMasterList<PackingMaterial>
      title="Packing Material"
      breadcrumbParent={{ label: 'Items', href: '/masters/items' }}
      breadcrumbLabel="Packing Material"
      totalLabel="packing materials"
      addButtonLabel="Add Packing Material"
      data={packingMaterials}
      loading={isLoading}
      pagination={paginationProps(meta?.total)}
      onSearch={setSearch}
      searchPlaceholder="Search by code or name..."
      onOpen={() => setFormOpened(true)}
      columns={[
        { title: 'Code', dataIndex: 'code', key: 'code', width: 110 },
        { title: 'Name', dataIndex: 'name', key: 'name' },
        { title: 'Category', dataIndex: 'category', key: 'category' },
        { title: 'UOM', dataIndex: 'uom', key: 'uom', width: 90 },
        { title: 'Price', dataIndex: 'price', key: 'price', width: 100 },
      ]}
      renderFields={() =>
        lookupsLoading ? (
          <Skeleton active />
        ) : (
          <>
            <FormField
              label="Item Name"
              name="name"
              rules={[{ required: true, message: 'Item name is required' }]}
            />
            <FormField
              label="Category"
              name="categoryId"
              fieldType="select"
              {...categoriesSelect}
              options={categoryOptions}
              rules={[{ required: true, message: 'Category is required' }]}
            />
            <FormField
              label="UOM"
              name="uomId"
              fieldType="select"
              options={uomOptions}
              rules={[{ required: true, message: 'UOM is required' }]}
            />
            <FormField label="Price" name="price" fieldType="number" />
          </>
        )
      }
      onSubmit={async (values, editing) => {
        const payload = {
          name: values.name as string,
          categoryId: values.categoryId as string,
          category: categoryOptions.find(o => o.value === values.categoryId)?.label ?? '',
          uomId: values.uomId as string,
          uom: uomOptions.find(o => o.value === values.uomId)?.label ?? '',
          price: values.price as number | undefined,
        }
        if (editing) {
          await updatePackingMaterial({ id: editing.id, payload })
        } else {
          await createPackingMaterial(payload)
        }
      }}
      onDelete={async record => {
        await deletePackingMaterial(record.id)
      }}
    />
  )
}
