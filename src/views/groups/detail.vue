<template>
  <div class="page">
    <GroupDetailContent :group-id="groupId" show-back @back="$router.push('/groups')" />
  </div>
</template>

<script setup>
import { computed } from 'vue'
import { useRoute } from 'vue-router'
import GroupDetailContent from '@/components/GroupDetailContent.vue'

const route = useRoute()
const groupId = computed(() => Number(route.params.id))
</script>
