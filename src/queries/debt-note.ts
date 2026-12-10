import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { toast } from "react-toastify"
import api from "@/utils/api"
import { DebtNote, CreateDebtNoteDto } from "@/models/debt-note"
import { invalidateResourceQueries, invalidateCustomerRewardQueries } from "@/utils/query-helpers"
import { handleApiError } from "@/utils/error-handler"
// import { usePaginationQuery } from "@/hooks/use-pagination-query"

// ========== QUERY KEYS ==========
export const debtNoteKeys = {
  all: ["debt-notes"] as const,
  lists: () => [...debtNoteKeys.all, "list"] as const,
  list: (params?: Record<string, unknown>) =>
    [...debtNoteKeys.lists(), params] as const,
  details: () => [...debtNoteKeys.all, "detail"] as const,
  detail: (id: number) => [...debtNoteKeys.details(), id] as const,
  overdueSetting: () => [...debtNoteKeys.all, "overdue-setting"] as const,
} as const

// ========== DEBT NOTE HOOKS ==========

/**
 * Hook lấy danh sách công nợ (dùng POST /debt-notes/search)
 * Trả về kèm statistics từ API
 */
export const useDebtNotesQuery = (params?: Record<string, unknown>) => {
  const page = (params?.page as number) || 1
  const limit = (params?.limit as number) || 10

  return useQuery({
    queryKey: debtNoteKeys.list(params),
    queryFn: async () => {
      const payload: Record<string, unknown> = { page, limit }

      Object.keys(params || {}).forEach(key => {
        if (!['page', 'limit', 'sort_by', 'sort_direction'].includes(key) && params?.[key] !== undefined && params?.[key] !== null && params?.[key] !== '') {
          payload[key] = params[key]
        }
      })

      if (params?.sort_by) {
        payload.sort = `${params.sort_by}:${params.sort_direction || 'DESC'}`
      }

      // Interceptor của server sẽ wrap response thành: { success, data, pagination: { total, ... }, summary }
      // Một số module cũ hoặc server cũ có thể trả total ở root. Ta lấy linh hoạt để luôn đúng.
      const response = await api.postRaw<any>('/debt-notes/search', payload)

      const items = response.data || []
      const total = response.pagination?.total ?? response.total ?? items.length
      const currentPage = response.pagination?.page ?? response.page ?? page
      const currentLimit = response.pagination?.limit ?? response.limit ?? limit

      return {
        data: {
          items,
          total,
          page: currentPage,
          limit: currentLimit,
          total_pages: Math.ceil(total / currentLimit),
          has_next: currentPage * currentLimit < total,
          has_prev: currentPage > 1,
          summary: response.summary
        },
        status: 200,
        message: 'Success',
        success: true
      }
    },
    refetchOnMount: true,
    staleTime: 0,
  })
}

/**
 * Hook lấy công nợ theo ID
 */
export const useDebtNoteQuery = (id: number) => {
  return useQuery({
    queryKey: debtNoteKeys.detail(id),
    queryFn: async () => {
      const response = await api.get<DebtNote>(`/debt-notes/${id}`)
      return response
    },
    enabled: !!id,
  })
}

export const useDebtOverdueSettingQuery = () => {
  return useQuery({
    queryKey: debtNoteKeys.overdueSetting(),
    queryFn: async () => {
      return api.get<{ key: string; value: number; description: string }>("/debt-notes/settings/overdue")
    },
  })
}

export const useUpdateDebtOverdueSettingMutation = () => {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (months: number) => {
      return api.patchRaw<{ key: string; value: number; description: string }>(
        "/debt-notes/settings/overdue",
        { months },
      )
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: debtNoteKeys.all })
      queryClient.invalidateQueries({ queryKey: ["dashboard"] })
      toast.success("Đã cập nhật cấu hình quá hạn công nợ")
    },
    onError: (error: unknown) => {
      handleApiError(error, "Có lỗi xảy ra khi cập nhật cấu hình quá hạn")
    },
  })
}

/**
 * Hook tạo phiếu nợ
 */
export const useCreateDebtNoteMutation = () => {
  return useMutation({
    mutationFn: async (debtNote: CreateDebtNoteDto) => {
      const response = await api.postRaw<DebtNote>("/debt-notes", debtNote as unknown as Record<string, unknown>)
      return response
    },
    onSuccess: () => {
      invalidateResourceQueries("/debt-notes")
      toast.success("Tạo phiếu nợ thành công!")
    },
    onError: (error: unknown) => {
      handleApiError(error, "Có lỗi xảy ra khi tạo phiếu nợ")
    },
  })
}

/**
 * @deprecated Hook trả nợ cũ - KHÔNG SỬ DỤNG NỮA
 * 
 * Chức năng trả nợ đã được chuyển sang API mới:
 * - Endpoint: POST /payments/settle-debt
 * - Hook mới: useSettleAndRolloverMutation (trong payment.ts)
 * 
 * Lý do thay đổi:
 * - Backend tự động phân bổ thanh toán theo FIFO
 * - Hỗ trợ chốt sổ công nợ theo mùa vụ
 * - Tự động tạo phiếu thu và cập nhật phiếu nợ
 */
// export const usePayDebtMutation = () => { ... } - ĐÃ XÓA

/**
 * Hook xóa phiếu nợ
 */
export const useDeleteDebtNoteMutation = () => {
  return useMutation({
    mutationFn: async (id: number) => {
      const response = await api.delete(`/debt-notes/${id}`)
      return response
    },
    onSuccess: () => {
      invalidateResourceQueries("/debt-notes")
      toast.success("Xóa phiếu nợ thành công!")
    },
    onError: (error: unknown) => {
      handleApiError(error, "Có lỗi xảy ra khi xóa phiếu nợ")
    },
  })
}

/**
 * Hook xem preview thông tin tích lũy trước khi chốt sổ
 */
export const useRewardPreviewQuery = (debtNoteId: number, additionalAmount: number = 0) => {
  return useQuery({
    queryKey: ['customer-reward-preview', debtNoteId, additionalAmount],
    queryFn: async () => {
      const response = await api.get<any>(`/customer-rewards/preview/${debtNoteId}?additional_amount=${additionalAmount}`)
      return response
    },
    enabled: !!debtNoteId && debtNoteId > 0,
  })
}

/**
 * Hook chốt sổ công nợ cuối vụ
 * Xử lý tích lũy và tặng quà nếu đủ điều kiện
 */
export const useCloseSeasonDebtNoteMutation = () => {
  return useMutation({
    mutationFn: async ({ 
      id, 
      data 
    }: { 
      id: number
      data: {
        gift_description?: string
        gift_value?: number
        notes?: string
        manual_remaining_amount?: number
      }
    }) => {
      const response = await api.postRaw<{success: boolean
        debt_note_id: number
        customer_name: string
        season_name: string
        previous_pending: number
        current_debt: number
        total_accumulated: number
        reward_given: boolean
        reward_count: number
        reward_threshold: number
        remaining_amount: number
        shortage_to_next_reward: number
        message: string
        pagination?: any
      }>(`/debt-notes/${id}/close-season`, data)
      return response
    },
    onSuccess: (response) => {
      invalidateCustomerRewardQueries()
      invalidateResourceQueries("/debt-notes")
      toast.success(response.message || "Chốt sổ công nợ thành công!")
    },
    onError: (error: unknown) => {
      handleApiError(error, "Có lỗi xảy ra khi chốt sổ công nợ")
    },
  })
}

/**
 * Hook hoàn tác chốt sổ công nợ
 */
export const useReverseCloseDebtNoteMutation = () => {
  return useMutation({
    mutationFn: async ({ id, reason }: { id: number; reason: string }) => {
      const response = await api.postRaw<{
        success: boolean
        debt_note_id: number
        closure_id: number
        reward_history_cancelled: number
        gift_cost_removed: number
        inventory_reversal_transaction_ids: number[]
        message: string
      }>(`/debt-notes/${id}/reverse-close`, { reason })
      return response
    },
    onSuccess: (response) => {
      invalidateCustomerRewardQueries()
      invalidateResourceQueries("/debt-notes")
      invalidateResourceQueries("/customer-rewards")
      invalidateResourceQueries("/inventory")
      toast.success(response.message || "Hoàn tác chốt sổ công nợ thành công!")
    },
    onError: (error: unknown) => {
      handleApiError(error, "Có lỗi xảy ra khi hoàn tác chốt sổ công nợ")
    },
  })
}

/**
 * Hook tìm kiếm thông tin tích lũy khách hàng
 */
export const useRewardTrackingQuery = (params?: Record<string, unknown>) => {
  return useQuery({
    queryKey: ['reward-tracking', params],
    queryFn: async () => {
      const response = await api.postRaw<{items: any[]
        total: number
        page: number
        limit: number
        reward_threshold: number
        pagination?: any
      }>('/customer-rewards/tracking', params || {})
      return response
    },
  })
}

/**
 * Hook cập nhật mốc tặng quà riêng cho khách hàng
 */
export const useUpdateRewardThresholdMutation = () => {
  return useMutation({
    mutationFn: async ({
      customerId,
      rewardThreshold,
    }: {
      customerId: number
      rewardThreshold?: number | null
    }) => {
      const response = await api.patchRaw<any>(
        `/customer-rewards/tracking/${customerId}/threshold`,
        { reward_threshold: rewardThreshold ?? null },
      )
      return response
    },
    onSuccess: () => {
      invalidateResourceQueries('reward-tracking')
      toast.success("Cập nhật mốc tặng quà thành công!")
    },
    onError: (error: unknown) => {
      handleApiError(error, "Có lỗi xảy ra khi cập nhật mốc tặng quà")
    },
  })
}

/**
 * Hook tìm kiếm lịch sử quà tặng
 */
export const useRewardHistoryQuery = (params?: Record<string, unknown>) => {
  return useQuery({
    queryKey: ['reward-history', params],
    queryFn: async () => {
      const response = await api.postRaw<{items: any[]
        total: number
        page: number
        limit: number
        pagination?: any
      }>('/customer-rewards/history', params || {})
      return response
    },
  })
}

/** Một nhóm số liệu quà tặng theo trạng thái trao quà */
export type RewardHistorySummaryBucket = {
  count: number
  total_value: number
}

/** Tổng giá trị quà tặng theo trạng thái trao quà */
export type RewardHistorySummary = {
  pending: RewardHistorySummaryBucket
  delivered: RewardHistorySummaryBucket
  cancelled: RewardHistorySummaryBucket
  total: RewardHistorySummaryBucket
}

/**
 * Hook thống kê tổng giá trị quà tặng theo trạng thái (chưa giao / đã giao)
 * Dùng chung bộ lọc với danh sách lịch sử (mùa vụ, khách hàng, loại quà)
 */
export const useRewardHistorySummaryQuery = (params?: Record<string, unknown>) => {
  return useQuery({
    queryKey: ['reward-history', 'summary', params],
    queryFn: async () => {
      const response = await api.postRaw<RewardHistorySummary>(
        '/customer-rewards/history/summary',
        params || {},
      )
      return response
    },
  })
}

/**
 * Hook tạo quà tặng thủ công
 */
export const useCreateManualRewardMutation = () => {
  return useMutation({
    mutationFn: async (data: {
      customer_id: number;
      gift_description: string;
      gift_status?: string;
      gift_value?: number;
      notes?: string;
      manual_deduct_amount?: number;
      season_id?: number;
      rice_crop_id?: number;
      gift_product_id?: number;
      gift_quantity?: number;
      gift_unit_price?: number;
      reward_type?: string; // ACCUMULATION_REWARD | APPRECIATION_GIFT
    }) => {
      const response = await api.postRaw<{success: boolean; message: string
        pagination?: any
      }>('/customer-rewards', data);
      return response;
    },
    onSuccess: () => {
      invalidateResourceQueries('reward-tracking');
      invalidateResourceQueries('reward-history');
      toast.success("Tạo quà tặng thủ công thành công!");
    },
    onError: (error: unknown) => {
      handleApiError(error, "Có lỗi xảy ra khi tạo quà tặng");
    },
  });
}

/**
 * Hook cập nhật lịch sử quà tặng
 */
export const useUpdateRewardHistoryMutation = () => {
  return useMutation({
    mutationFn: async ({ id, data }: { id: number; data: any }) => {
      const response = await api.patchRaw<{success: boolean; message: string
        pagination?: any
      }>(`/customer-rewards/history/${id}`, data);
      return response;
    },
    onSuccess: () => {
      invalidateResourceQueries('reward-history');
      invalidateResourceQueries('farm-gift-costs'); // Cập nhật cả bảng chi phí nếu có
      toast.success("Cập nhật quà tặng thành công!");
    },
    onError: (error: unknown) => {
      handleApiError(error, "Có lỗi xảy ra khi cập nhật quà tặng");
    },
  });
}

/**
 * Hook xóa lịch sử quà tặng
 */
export const useDeleteRewardHistoryMutation = () => {
  return useMutation({
    mutationFn: async (id: number) => {
      const response = await api.delete(`/customer-rewards/history/${id}`);
      return response;
    },
    onSuccess: () => {
      invalidateResourceQueries('reward-tracking');
      invalidateResourceQueries('reward-history');
      invalidateResourceQueries('farm-gift-costs');
      toast.success("Xóa lịch sử quà tặng thành công!");
    },
    onError: (error: unknown) => {
      handleApiError(error, "Có lỗi xảy ra khi xóa lịch sử quà tặng");
    },
  });
}

/** Kết quả xóa "Tích lũy hiện tại" của nhiều khách hàng */
export type ResetCustomerRewardResult = {
  success: boolean
  message: string
  reset_count: number
  skipped_count: number
  total_reset_amount: number
  skipped: Array<{ customer_id: number; reason: string }>
}

/**
 * Hook xóa "Tích lũy hiện tại" (pending_amount) của nhiều khách hàng.
 * Tổng tích lũy, số lần nhận quà và lịch sử quà tặng được giữ nguyên.
 */
export const useResetCustomerRewardMutation = () => {
  return useMutation({
    mutationFn: async (data: { customer_ids: number[]; reason: string }) => {
      const response = await api.postRaw<ResetCustomerRewardResult>(
        '/customer-rewards/tracking/reset',
        data,
      )
      return response
    },
    onSuccess: () => {
      invalidateResourceQueries('reward-tracking')
      invalidateResourceQueries('reward-reset-history')
      invalidateCustomerRewardQueries()
      toast.success("Xóa tích lũy khách hàng thành công!")
    },
    onError: (error: unknown) => {
      handleApiError(error, "Có lỗi xảy ra khi xóa tích lũy khách hàng")
    },
  })
}

/**
 * Hook lấy danh sách lịch sử xóa tích lũy hiện tại
 */
export const useRewardResetHistoryQuery = (params?: Record<string, unknown>) => {
  return useQuery({
    queryKey: ['reward-reset-history', params],
    queryFn: async () => {
      const response = await api.postRaw<{
        items: any[]
        total: number
        page: number
        limit: number
      }>('/customer-rewards/tracking/reset-history', params || {})
      return response
    },
  })
}

/**
 * Hook khôi phục lại phần tích lũy đã xóa
 */
export const useRestoreCustomerRewardMutation = () => {
  return useMutation({
    mutationFn: async (id: number) => {
      const response = await api.postRaw<{
        success: boolean
        message: string
        restored_amount: number
      }>(`/customer-rewards/tracking/reset-history/${id}/restore`, {})
      return response
    },
    onSuccess: () => {
      invalidateResourceQueries('reward-tracking')
      invalidateResourceQueries('reward-reset-history')
      invalidateCustomerRewardQueries()
      toast.success("Khôi phục tích lũy khách hàng thành công!")
    },
    onError: (error: unknown) => {
      handleApiError(error, "Có lỗi xảy ra khi khôi phục tích lũy khách hàng")
    },
  })
}

