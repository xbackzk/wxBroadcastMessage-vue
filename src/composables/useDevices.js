import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { listDevices } from '@/api/device'

/** 设备下拉框，记住上次选的那台，每 10 秒刷一次在线状态。实时监看和微信镜像两个页面共用。 */
export function useDevices() {
  const devices = ref([])
  const deviceId = ref(Number(localStorage.getItem('wxb_device_id')) || undefined)
  let timer = null
  const device = computed(() => devices.value.find((d) => d.id === deviceId.value) || null)

  async function refresh() {
    const page = await listDevices({ page: 1, size: 100 })
    devices.value = page.records
    if (!devices.value.some((d) => d.id === deviceId.value)) deviceId.value = devices.value.length ? devices.value[0].id : undefined
  }

  watch(deviceId, (value) => value && localStorage.setItem('wxb_device_id', String(value)))

  onMounted(async () => {
    await refresh()
    timer = setInterval(refresh, 10000)
  })

  onBeforeUnmount(() => clearInterval(timer))

  return { devices, deviceId, device, refresh }
}
