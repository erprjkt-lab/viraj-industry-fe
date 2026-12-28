import dayjs from 'dayjs'
import type { Dayjs } from 'dayjs'

// Compared to the minute, the way the pickers show them: saved times carry
// seconds, so a plain compare rejected 11:38 against a start of 11:38:40.
export const notInFuture = {
  validator: async (_: unknown, value?: Dayjs) => {
    if (value?.isAfter(dayjs(), 'minute')) throw new Error('Cannot be in the future')
  },
}

export const notBefore = (earliest: Dayjs | string | undefined, message: string) => ({
  validator: async (_: unknown, value?: Dayjs) => {
    if (value && earliest && value.isBefore(dayjs(earliest), 'minute')) throw new Error(message)
  },
})
