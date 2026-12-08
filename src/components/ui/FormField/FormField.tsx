import { DatePicker, Form, Input, InputNumber, Select, Switch, TimePicker } from 'antd'
import type { FormItemProps, SelectProps } from 'antd'
import type { FC, ReactElement, ReactNode } from 'react'
import { loadMoreRender } from '../loadMoreRender'

type FieldType =
  | 'text'
  | 'textarea'
  | 'number'
  | 'select'
  | 'multiselect'
  | 'switch'
  | 'date'
  | 'datetime'
  | 'time'
  | 'custom'

interface SelectOption {
  label: string
  value: string | number
}

export interface FormFieldProps extends Omit<FormItemProps, 'children'> {
  fieldType?: FieldType
  placeholder?: string
  options?: SelectOption[]
  disabled?: boolean
  /** Set when the lookup behind `options` has more rows than were fetched —
   *  adds a "Load more" footer to the dropdown. See useLookupPaging. */
  hasMore?: boolean
  onLoadMore?: () => void
  loadingMore?: boolean
  /** A ready-made "Load more" footer, as usePagedLookup returns it. Takes
   *  precedence over hasMore/onLoadMore. */
  popupRender?: (menu: ReactElement) => ReactElement
  /** Server-side search and pick memory, as usePagedLookup's `select` carries. */
  onSearch?: (text: string) => void
  onSelect?: (value: unknown) => void
  onOpenChange?: (open: boolean) => void
  labelRender?: SelectProps['labelRender']
  children?: ReactNode
}

export const FormField: FC<FormFieldProps> = ({
  fieldType = 'text',
  placeholder,
  options = [],
  disabled,
  hasMore,
  onLoadMore,
  loadingMore,
  popupRender: popupRenderProp,
  onSearch,
  onSelect,
  onOpenChange,
  labelRender,
  children,
  ...formItemProps
}) => {
  const popupRender =
    popupRenderProp ??
    (onLoadMore ? loadMoreRender(Boolean(hasMore), onLoadMore, loadingMore) : undefined)

  const renderControl = () => {
    if (children) return children

    switch (fieldType) {
      case 'textarea':
        return <Input.TextArea placeholder={placeholder} disabled={disabled} rows={3} />
      case 'number':
        return (
          <InputNumber placeholder={placeholder} disabled={disabled} style={{ width: '100%' }} />
        )
      case 'select':
        return (
          <Select
            placeholder={placeholder}
            disabled={disabled}
            options={options}
            showSearch
            popupRender={popupRender}
            onSearch={onSearch}
            onSelect={onSelect}
            onOpenChange={onOpenChange}
            labelRender={labelRender}
            filterOption={(input, option) =>
              String(option?.label ?? '')
                .toLowerCase()
                .includes(input.toLowerCase())
            }
          />
        )
      case 'multiselect':
        return (
          <Select
            mode="multiple"
            placeholder={placeholder}
            disabled={disabled}
            options={options}
            allowClear
            showSearch
            popupRender={popupRender}
            onSearch={onSearch}
            onSelect={onSelect}
            onOpenChange={onOpenChange}
            labelRender={labelRender}
            filterOption={(input, option) =>
              String(option?.label ?? '')
                .toLowerCase()
                .includes(input.toLowerCase())
            }
          />
        )
      case 'switch':
        return <Switch disabled={disabled} />
      case 'date':
        return <DatePicker disabled={disabled} style={{ width: '100%' }} />
      case 'datetime':
        return (
          <DatePicker
            disabled={disabled}
            style={{ width: '100%' }}
            showTime={{ format: 'HH:mm' }}
            format="DD-MM-YYYY HH:mm"
            needConfirm={false}
          />
        )
      case 'time':
        return (
          <TimePicker
            disabled={disabled}
            style={{ width: '100%' }}
            format="HH:mm"
            needConfirm={false}
          />
        )
      default:
        return <Input placeholder={placeholder} disabled={disabled} />
    }
  }

  return <Form.Item {...formItemProps}>{renderControl()}</Form.Item>
}
