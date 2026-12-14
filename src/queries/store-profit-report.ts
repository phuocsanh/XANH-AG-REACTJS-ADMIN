/**
 * React Query hooks cho báo cáo lợi nhuận cửa hàng (Store Profit Report)
 */

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import api from '@/utils/api';
import { message } from 'antd';
import type {
  InvoiceProfit,
  SeasonStoreProfit,
  CustomerProfitReport,
  RiceCropProfit,
  PeriodReport,
  ProductSeasonSales,
  ProductTypesSeasonProfit,
  CustomerSeasonSales,
} from '@/models/store-profit';

// ==================== QUERY KEYS ====================

export const storeProfitReportKeys = {
  all: ['store-profit-reports'] as const,
  taxRevenueCutoverDate: () => [...storeProfitReportKeys.all, 'tax-revenue-cutover-date'] as const,
  invoice: (invoiceId: number) => [...storeProfitReportKeys.all, 'invoice', invoiceId] as const,
  season: (seasonId: number) => [...storeProfitReportKeys.all, 'season', seasonId] as const,
  customer: (customerId: number, filters?: {
    customerName?: string;
    seasonId?: number;
    startDate?: string;
    endDate?: string;
  }) => [...storeProfitReportKeys.all, 'customer', customerId, filters] as const,
  period: (startDate: string, endDate: string, taxableFilter: string, sortBy?: string, sortOrder?: string) => [...storeProfitReportKeys.all, 'period', startDate, endDate, taxableFilter, sortBy, sortOrder] as const,
};

export type TaxRevenueCutoverDateSetting = {
  cutover_date: string
}

type SyncTaxableDataV2Result = {
  productsUpdated?: number
  salesItemsUpdated?: number
  failedProductIds?: number[]
}

// ==================== QUERIES ====================

/**
 * Lấy báo cáo lợi nhuận chi tiết của một đơn hàng
 * @param invoiceId - ID của hóa đơn
 */
export const useInvoiceProfit = (invoiceId: number) => {
  return useQuery({
    queryKey: storeProfitReportKeys.invoice(invoiceId),
    queryFn: async () => {
      const response = await api.get<any>(`/store-profit-report/invoice/${invoiceId}`);
      return response as InvoiceProfit;
    },
    enabled: !!invoiceId && invoiceId > 0,
  });
};

/**
 * Lấy báo cáo lợi nhuận chi tiết của một đơn hàng theo mã (code)
 * @param code - Mã của hóa đơn
 */
export const useInvoiceProfitByCodeQuery = (code: string) => {
  return useQuery({
    queryKey: [...storeProfitReportKeys.all, 'invoice-code', code] as const,
    queryFn: async () => {
      const response = await api.get<any>(`/store-profit-report/invoice/code/${code}`);
      return response as InvoiceProfit;
    },
    enabled: !!code && code.length > 0,
  });
};

/**
 * Lấy báo cáo lợi nhuận tổng hợp theo mùa vụ
 * Bao gồm: Doanh thu, Giá vốn, Chi phí vận hành, Lợi nhuận ròng, Top customers, Top products
 * @param seasonId - ID của mùa vụ
 */
export const useSeasonStoreProfit = (seasonId: number) => {
  return useQuery({
    queryKey: storeProfitReportKeys.season(seasonId),
    queryFn: async () => {
      const response = await api.get<any>(`/store-profit-report/season/${seasonId}`);
      return response as SeasonStoreProfit;
    },
    enabled: !!seasonId && seasonId > 0,
  });
};

export const useProductSeasonSales = (productId: number, seasonId: number) => {
  return useQuery({
    queryKey: [...storeProfitReportKeys.all, 'product-season', productId, seasonId],
    queryFn: async () => {
      const response = await api.get<ProductSeasonSales>(
        `/store-profit-report/season/${seasonId}/product/${productId}`,
      );
      return response;
    },
    enabled: productId > 0 && seasonId > 0,
  });
};

/** Lấy lợi nhuận gộp của một hoặc nhiều loại sản phẩm trong mùa vụ. */
export const useProductTypesSeasonProfit = (seasonId: number, productTypeIds: number[]) => {
  const normalizedIds = [...new Set(productTypeIds)].sort((a, b) => a - b);

  return useQuery({
    queryKey: [...storeProfitReportKeys.all, 'season-product-types-profit', seasonId, normalizedIds],
    queryFn: async () => api.get<ProductTypesSeasonProfit>(
      `/store-profit-report/season/${seasonId}/product-types/profit?productTypeIds=${normalizedIds.join(',')}`,
    ),
    enabled: seasonId > 0 && normalizedIds.length > 0,
  });
};

/** Lấy tổng tiền bán theo khách hàng trong một mùa vụ. */
export const useCustomerSeasonSales = (customerId: number, seasonId: number) => {
  return useQuery({
    queryKey: [...storeProfitReportKeys.all, 'customer-season-sales', customerId, seasonId],
    queryFn: async () => {
      return api.get<CustomerSeasonSales>(
        `/store-profit-report/season/${seasonId}/customer/${customerId}/sales`,
      );
    },
    enabled: customerId > 0 && seasonId > 0,
  });
};

/**
 * Lấy báo cáo lợi nhuận theo khách hàng
 * Xem lịch sử lợi nhuận từ các đơn hàng của một khách hàng cụ thể
 * @param customerId - ID của khách hàng
 * @param seasonId - (Optional) Lọc theo mùa vụ
 * @param startDate - (Optional) Lọc từ ngày (YYYY-MM-DD)
 * @param endDate - (Optional) Lọc đến ngày (YYYY-MM-DD)
 */
export const useCustomerProfitReport = (
  customerId: number,
  filters?: {
    customerName?: string;
    seasonId?: number;
    startDate?: string;
    endDate?: string;
  }
) => {
  return useQuery({
    queryKey: storeProfitReportKeys.customer(customerId, filters),
    queryFn: async () => {
      const params = new URLSearchParams();
      if (filters?.customerName) params.append('customerName', filters.customerName);
      if (filters?.seasonId) params.append('seasonId', filters.seasonId.toString());
      if (filters?.startDate) params.append('startDate', filters.startDate);
      if (filters?.endDate) params.append('endDate', filters.endDate);

      const queryString = params.toString();
      const url = `/store-profit-report/customer/${customerId}${queryString ? `?${queryString}` : ''}`;
      
      const response = await api.get<any>(url);
      return response as CustomerProfitReport;
    },
    enabled: (!!customerId && customerId > 0) || (customerId === 0 && !!filters?.customerName),
  });
};

/**
 * Lấy báo cáo lợi nhuận theo Ruộng lúa (Rice Crop)
 * @param riceCropId - ID của Ruộng lúa
 */
export const useRiceCropProfitQuery = (riceCropId: number) => {
  return useQuery({
    queryKey: [...storeProfitReportKeys.all, 'rice-crop', riceCropId] as const,
    queryFn: async () => {
      const response = await api.get<any>(`/store-profit-report/rice-crop/${riceCropId}`);
      return response as RiceCropProfit;
    },
    enabled: !!riceCropId && riceCropId > 0,
  });
};

/**
 * Lấy báo cáo doanh thu và lợi nhuận theo khoảng thời gian
 * @param startDate - Từ ngày (YYYY-MM-DD)
 * @param endDate - Đến ngày (YYYY-MM-DD)
 * @param taxableFilter - Lọc theo hóa đơn ('all', 'yes', 'no')
 */
export const usePeriodStoreProfitReport = (
  startDate: string, 
  endDate: string, 
  taxableFilter: string = 'all',
  sortBy: string = 'sale_date',
  sortOrder: 'ASC' | 'DESC' = 'DESC',
  onlyRecentTaxedProducts?: string
) => {
  return useQuery({
    queryKey: [...storeProfitReportKeys.period(startDate, endDate, taxableFilter, sortBy, sortOrder), onlyRecentTaxedProducts],
    queryFn: async () => {
      const response = await api.get<PeriodReport>(`/store-profit-report/period`, {
        startDate, 
        endDate,
        taxableFilter,
        sortBy,
        sortOrder,
        onlyRecentTaxedProducts
      });
      return response;
    },
    enabled: !!startDate && !!endDate,
  });
};

export const useTaxRevenueCutoverDateQuery = () => {
  return useQuery({
    queryKey: storeProfitReportKeys.taxRevenueCutoverDate(),
    queryFn: async () => {
      const response = await api.get<TaxRevenueCutoverDateSetting>(`/store-profit-report/tax-revenue/cutover-date`);
      return response;
    },
  });
};

export const useUpdateTaxRevenueCutoverDateMutation = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (cutoverDate: string) => {
      const response = await api.putRaw<TaxRevenueCutoverDateSetting>(
        '/store-profit-report/tax-revenue/cutover-date',
        { cutover_date: cutoverDate }
      );
      return response;
    },
    onSuccess: (response) => {
      message.success(`Đã lưu ngày cutover: ${response.cutover_date}`);
      queryClient.invalidateQueries({ queryKey: storeProfitReportKeys.taxRevenueCutoverDate() });
      queryClient.invalidateQueries({ queryKey: storeProfitReportKeys.all });
    },
    onError: (error: any) => {
      const errorMsg = error.response?.data?.message || error.message || 'Vui lòng thử lại sau';
      message.error(`Lỗi khi lưu ngày cutover: ${errorMsg}`);
    }
  });
};

/**
 * Hook mutation để đồng bộ dữ liệu tồn kho thuế (Taxable Pool)
 */
export const useSyncTaxableDataMutation = () => {
  const queryClient = useQueryClient();
  
  return useMutation({
    mutationFn: async () => {
      // Sử dụng api.instance để bỏ qua unwrap nếu cần hoặc gọi trực tiếp
      const response = await api.instance.post('/inventory/sync-taxable-data', {});
      return response.data;
    },
    onSuccess: (response: any) => {
      // Backend trả về bọc trong { success, data }
      const data = response.data || response;
      message.success(`Đã đồng bộ xong: ${data.productsUpdated || 0} sản phẩm, ${data.salesItemsUpdated || 0} item bán hàng.`);
      // Refetch các báo cáo lợi nhuận để cập nhật số liệu mới
      queryClient.invalidateQueries({ queryKey: storeProfitReportKeys.all });
    },
    onError: (error: any) => {
      console.error('❌ Lỗi đồng bộ:', error);
      const errorMsg = error.response?.data?.message || error.message || 'Vui lòng thử lại sau';
      message.error(`Lỗi khi đồng bộ dữ liệu: ${errorMsg}`);
    }
  });
};

/**
 * Hook mutation để đồng bộ dữ liệu tồn kho thuế V2 - Có lọc ngày
 */
export const useSyncTaxableDataV2Mutation = () => {
  const queryClient = useQueryClient();
  
  return useMutation({
    mutationFn: async (startDate: string) => {
      const response = await api.instance.post('/inventory/sync-taxable-data-v2', { startDate });
      return response.data;
    },
    onSuccess: (response: any) => {
      const data: SyncTaxableDataV2Result = response.data?.data || response.data || response;
      const failedProductIds = data.failedProductIds || [];
      if (failedProductIds.length > 0) {
        const failedIds = failedProductIds.slice(0, 10).map((id) => `#${id}`).join(', ');
        const remainingCount = failedProductIds.length - 10;
        message.warning(
          `Đồng bộ xong ${data.productsUpdated || 0} sản phẩm; ${failedProductIds.length} sản phẩm lỗi (${failedIds}${remainingCount > 0 ? ` và ${remainingCount} sản phẩm khác` : ''}). Có thể chạy lại đồng bộ để thử lại.`,
          10,
        );
      } else {
        message.success(`Đồng bộ xong: ${data.productsUpdated || 0} sản phẩm, ${data.salesItemsUpdated || 0} item bán hàng.`);
      }
      queryClient.invalidateQueries({ queryKey: storeProfitReportKeys.all });
    },
    onError: (error: any) => {
      console.error('❌ Lỗi đồng bộ V2:', error);
      const errorMsg = error.response?.data?.message || error.message || 'Vui lòng thử lại sau';
      message.error(`Lỗi khi đồng bộ dữ liệu: ${errorMsg}`);
    }
  });
};
