import type { Field, Item, ZeroPoint } from '../core/types'

export const staffs = ['北滩尺', '滩桥尺', '外湾尺']

export const fields: Field[] = [
  { key: 'minute', label: '距 08:00', type: 'number', unit: '分钟', min: 0, max: 720 },
  { key: 'staff', label: '潮尺', type: 'select', options: staffs },
  { key: 'height', label: '潮尺读数', type: 'number', unit: 'cm', min: -300, max: 500, step: 0.1 },
]

export const zeroFields: Field[] = [
  { key: 'staff', label: '潮尺', type: 'select', options: staffs },
  { key: 'from', label: '零点生效', type: 'number', unit: '分钟', min: 0, max: 720 },
  { key: 'to', label: '零点失效', type: 'number', unit: '分钟', min: 0, max: 720 },
  { key: 'offset', label: '换算到桥面基准', type: 'number', unit: 'cm', min: -100, max: 100, step: 0.1 },
]

export const seedZeroPoints: ZeroPoint[] = [
  { id: 'Z-01', staff: '北滩尺', from: 0, to: 180, offset: 0, note: '08:00–11:00 共用北滩尺零点，读数即桥面基准。' },
  { id: 'Z-02', staff: '北滩尺', from: 180, to: 720, offset: 5, note: '11:00 更换零点；晚到读数按测量时刻换算到桥面基准。' },
]

export const seedRecords: Item[] = [
  { id: 'T-00', name: '08:00 外湾读数', group: '退潮段', values: { minute: 0, staff: '北滩尺', height: 105 }, note: '模拟表第一个定时读数。' },
  { id: 'T-30', name: '08:30 滩桥读数', group: '退潮段', values: { minute: 30, staff: '北滩尺', height: 74 }, note: '同一训练零点。' },
  { id: 'T-60', name: '09:00 北滩读数', group: '退潮段', values: { minute: 60, staff: '北滩尺', height: 42 }, note: '用于估计最早潮位达线时刻。' },
  { id: 'T-90', name: '09:30 北滩读数', group: '平潮段', values: { minute: 90, staff: '北滩尺', height: 34 }, note: '读数接近本表低位。' },
  { id: 'T-135', name: '10:15 滩桥读数', group: '回涨段', values: { minute: 135, staff: '北滩尺', height: 41 }, note: '下一次涨潮前的对比点。' },
  { id: 'T-170', name: '10:50 滩桥读数', group: '回涨段', values: { minute: 170, staff: '北滩尺', height: 58 }, note: '里侧训练桥面净空进入临界区。' },
  { id: 'T-180', name: '11:00 北滩读数', group: '回涨段', values: { minute: 180, staff: '北滩尺', height: 76 }, note: '零点切换后的第一笔读数，换新零点计量。' },
  { id: 'T-195', name: '11:15 外湾读数', group: '回涨段', values: { minute: 195, staff: '北滩尺', height: 83 }, note: '零点更换后的晚到读数，按测量时刻换算到桥面基准。' },
  { id: 'T-195b', name: '11:15 外湾复读', group: '回涨段', values: { minute: 195, staff: '北滩尺', height: 90 }, note: '同一时刻的重读，数值与 T-195 不同，两笔都留待核对。' },
  { id: 'T-210', name: '11:30 滩桥读数', group: '回涨段', values: { minute: 210, staff: '滩桥尺', height: 92 }, note: '晚到读数，滩桥尺尚未登记零点，待补登后参与演算。' },
]
