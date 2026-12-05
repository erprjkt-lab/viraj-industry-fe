import { Form, Skeleton } from 'antd'
import type { FC } from 'react'
import { useState } from 'react'
import { SimpleMasterList } from '@/components/erp/SimpleMasterList'
import { useServerPagination } from '@/hooks/useServerPagination'
import { savedLabels, usePagedLookup } from '@/hooks/usePagedLookup'
import { FormField } from '@/components/ui/FormField'
import type { Consumable } from '@/types/masters'
import { MASTER_STATUS_OPTIONS } from '../../constants'
import {
  useConsumables,
  useCreateConsumable,
  useDeleteConsumable,
  useUpdateConsumable,
} from '../../hooks/useConsumables'
import { useItemCategories } from '../../hooks/useItemCategories'
import { useHsnGstAutofill } from '../../hooks/useHsnGstAutofill'
import { useUoms } from '../../hooks/useUoms'

export const ConsumableList: FC = () => {
  const [search, setSearch] = useState('')
  const { page, pageSize, paginationProps } = useServerPagination(20, search)
  const {
    data: consumables = [],
    meta,
    isLoading,
  } = useConsumables(page, pageSize, true, true, search || undefined)
  const { mutateAsync: createConsumable } = useCreateConsumable()
  const { mutateAsync: updateConsumable } = useUpdateConsumable()
  const { mutateAsync: deleteConsumable } = useDeleteConsumable()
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
    saved: savedLabels(consumables.map(r => [r.categoryId, r.category])),
  })
  const { data: uoms = [], isLoading: loadingUoms } = useUoms(1, 200, { enabled: formOpened })
  const [form] = Form.useForm()
  const {
    hsnCodeOptions,
    hsnSelect,
    onValuesChange: autofillGst,
    isLoading: loadingHsn,
  } = useHsnGstAutofill(form, formOpened)
  const lookupsLoading = loadingCategories || loadingUoms || loadingHsn

  const categoryOptions = categories.map(c => ({ label: c.name, value: String(c.id) }))
  const uomOptions = uoms.map(u => ({ label: u.name, value: String(u.id) }))

  return (
    <SimpleMasterList<Consumable>
      title="Consumables"
      breadcrumbParent={{ label: 'Items', href: '/masters/items' }}
      breadcrumbLabel="Consumable"
      totalLabel="consumables"
      addButtonLabel="Add Consumable"
      modalWidth={720}
      form={form}
      onValuesChange={autofillGst}
      data={consumables}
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
            <div className="erp-form-grid">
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
              <FormField label="Brand" name="brand" />
              <FormField
                label="UOM"
                name="uomId"
                fieldType="select"
                options={uomOptions}
                rules={[{ required: true, message: 'UOM is required' }]}
              />
              <FormField
                label="Alternate UOM"
                name="alternateUomId"
                fieldType="select"
                options={uomOptions}
              />
              <FormField
                label="HSN Code"
                name="hsnCode"
                fieldType="select"
                {...hsnSelect}
                options={hsnCodeOptions}
              />
              <FormField label="GST %" name="gstPercent" fieldType="number" />
              <FormField label="Price" name="price" fieldType="number" />
              <FormField
                label="Status"
                name="status"
                fieldType="select"
                options={MASTER_STATUS_OPTIONS}
                initialValue="active"
              />
              <FormField
                label="Batch Tracking"
                name="batchTracking"
                fieldType="switch"
                valuePropName="checked"
              />
              <FormField
                label="Heat Tracking"
                name="heatTracking"
                fieldType="switch"
                valuePropName="checked"
              />
              <FormField
                label="Serial Tracking"
                name="serialTracking"
                fieldType="switch"
                valuePropName="checked"
              />
            </div>
            <FormField label="Description" name="description" fieldType="textarea" />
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
          alternateUomId: values.alternateUomId as string | undefined,
          alternateUom: uomOptions.find(o => o.value === values.alternateUomId)?.label,
          hsnCode: values.hsnCode as string | undefined,
          gstPercent: values.gstPercent as number | undefined,
          description: values.description as string | undefined,
          status: (values.status as 'active' | 'inactive') ?? 'active',
          batchTracking: values.batchTracking as boolean | undefined,
          heatTracking: values.heatTracking as boolean | undefined,
          serialTracking: values.serialTracking as boolean | undefined,
          price: values.price as number | undefined,
        }
        if (editing) {
          await updateConsumable({ id: editing.id, payload })
        } else {
          await createConsumable(payload)
        }
      }}
      onDelete={async record => {
        await deleteConsumable(record.id)
      }}
    />
  )
}
