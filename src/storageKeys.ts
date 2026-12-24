export const STORAGE_KEYS = {
  workspaceV2: 'lucky_draw_workspace_v2',
  // Legacy v1 keys kept for one-time migration & clean reset
  settings: 'app_settings',
  contestants: 'lucky_draw_contestants',
  winnerHistory: 'lucky_draw_winner_history',
  numberBatches: 'lucky_draw_number_batches',
  activities: 'lucky_draw_activities',
  drawnNumbers: 'lucky_draw_drawn_numbers',
  groups: 'lucky_draw_groups',
  totalSpins: 'total_spins_count',
} as const;
