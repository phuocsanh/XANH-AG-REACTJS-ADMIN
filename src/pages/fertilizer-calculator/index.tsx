import React, { useMemo, useState } from "react"
import {
  Alert,
  Button,
  Card,
  Col,
  Divider,
  Row,
  Space,
  Table,
  Tag,
  Typography,
} from "antd"
import {
  CalculatorOutlined,
  DeleteOutlined,
  ExperimentOutlined,
  PlusOutlined,
  ReloadOutlined,
} from "@ant-design/icons"
import ComboBox from "@/components/common/combo-box"
import NumberInput from "@/components/common/number-input"
import NumberSliderInput from "@/components/common/number-slider-input"
import { useProductSearch } from "@/queries/product"
import type { Product } from "@/models/product.model"

const { Title, Text } = Typography

type NutrientKey = "n" | "p" | "k"

type Ingredient = {
  id: string
  productId?: number
  productCode?: string
  unitName?: string
  name: string
  availableKg: number
  n: number
  p: number
  k: number
}

type TargetNutrients = Record<NutrientKey, number | null>

type FertilizerProductOption = Partial<Product> & {
  label?: string
  value?: string | number
  unit_name?: string
  unit?: { name?: string }
}

type MixtureResult = {
  type: "exact" | "approximate"
  quantities: Record<string, number>
  actual: Record<NutrientKey, number>
  nutrientKg: Record<NutrientKey, number>
  errors: Record<NutrientKey, number>
  message: string
}

const nutrientLabels: Record<NutrientKey, string> = {
  n: "Đạm",
  p: "Lân",
  k: "Kali",
}

const FERTILIZER_PRODUCT_TYPE_ID = 5
// Khoảng giá trị cho phép NHẬP: bắt đầu từ 0 để người dùng xóa hẳn về 0 được
const KG_RANGE = { min: 0, max: 500 }
const PERCENT_RANGE = { min: 0, max: 100 }
// Thanh trượt bắt đầu từ 1 để kéo là có giá trị ngay (0 chỉ nhập bằng bàn phím)
const SLIDER_MIN = 1
const VI_NUMBER_FORMATTER = new Intl.NumberFormat("vi-VN", {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
})

const defaultIngredients: Ingredient[] = [
  {
    id: "ingredient-1",
    name: "",
    availableKg: 0,
    n: 0,
    p: 0,
    k: 0,
  },
  {
    id: "ingredient-2",
    name: "",
    availableKg: 0,
    n: 0,
    p: 0,
    k: 0,
  },
]

const formatKg = (value: number) =>
  `${new Intl.NumberFormat("vi-VN", {
    maximumFractionDigits: 2,
  }).format(value)} kg`

const formatPercent = (value: number) =>
  `${new Intl.NumberFormat("vi-VN", {
    maximumFractionDigits: 2,
  }).format(value)}%`

const formatViDecimal = (value: string | number | null | undefined) => {
  if (value === null || value === undefined || value === "") {
    return ""
  }

  const numberValue = Number(value)
  return Number.isFinite(numberValue) ? VI_NUMBER_FORMATTER.format(numberValue) : ""
}

const getAvailableKg = (ingredient: Ingredient) =>
  Math.max(0, Number(ingredient.availableKg || 0))

const getActiveNutrients = (target: TargetNutrients) =>
  (Object.keys(target) as NutrientKey[]).filter((key) => {
    const value = target[key]
    return value !== null && value !== undefined && Number.isFinite(value)
  })

const calculateActual = (
  ingredients: Ingredient[],
  quantities: Record<string, number>,
  totalWeight: number,
) => {
  const actual = { n: 0, p: 0, k: 0 }

  ingredients.forEach((ingredient) => {
    const quantity = quantities[ingredient.id] || 0
    actual.n += (quantity * ingredient.n) / totalWeight
    actual.p += (quantity * ingredient.p) / totalWeight
    actual.k += (quantity * ingredient.k) / totalWeight
  })

  return actual
}

const calculateMixture = (
  ingredients: Ingredient[],
  target: TargetNutrients,
): MixtureResult | null => {
  const activeNutrients = getActiveNutrients(target)
  const selectedIngredients = ingredients.filter((ingredient) => getAvailableKg(ingredient) > 0)
  const selectedTotal = selectedIngredients.reduce(
    (sum, ingredient) => sum + getAvailableKg(ingredient),
    0,
  )

  if (selectedTotal <= 0) {
    return null
  }

  const quantities = Object.fromEntries(
    ingredients.map((ingredient) => [ingredient.id, getAvailableKg(ingredient)]),
  )
  const actual = calculateActual(ingredients, quantities, selectedTotal)
  const nutrientKg = {
    n: (selectedTotal * actual.n) / 100,
    p: (selectedTotal * actual.p) / 100,
    k: (selectedTotal * actual.k) / 100,
  }
  const errors = Object.fromEntries(
    (Object.keys(actual) as NutrientKey[]).map((nutrient) => [
      nutrient,
      target[nutrient] === null ? 0 : actual[nutrient] - (target[nutrient] || 0),
    ]),
  ) as Record<NutrientKey, number>
  const isWithinTarget =
    activeNutrients.length === 0 ||
    activeNutrients.every((nutrient) => Math.abs(errors[nutrient]) <= 0.05)

  return {
    type: isWithinTarget ? "exact" : "approximate",
    quantities,
    actual,
    nutrientKg,
    errors,
    message:
      activeNutrients.length === 0
        ? "Tỷ lệ thực tế được tính từ số kg phân đã chọn."
        : isWithinTarget
          ? "Tỷ lệ thực tế đạt mục tiêu đã nhập."
          : "Tỷ lệ thực tế chưa đạt mục tiêu đã nhập.",
  }
}

const FertilizerCalculator: React.FC = () => {
  const [totalWeight, setTotalWeight] = useState<number | null>(null)
  const [target, setTarget] = useState<TargetNutrients>({ n: null, p: null, k: null })
  const [ingredients, setIngredients] = useState<Ingredient[]>(defaultIngredients)
  const [productSearchTerm, setProductSearchTerm] = useState("")

  const {
    data: fertilizerProductsData,
    isLoading: isLoadingFertilizerProducts,
    isFetching: isFetchingFertilizerProducts,
    hasNextPage,
    isFetchingNextPage,
    fetchNextPage,
  } = useProductSearch(
    productSearchTerm,
    20,
    true,
    { type_id: FERTILIZER_PRODUCT_TYPE_ID },
  )
  const fertilizerProductOptions = useMemo(() => {
    return (
      fertilizerProductsData?.pages.flatMap((page) =>
        page.data.map((product: Product & { label?: string; value?: number }) => ({
          ...product,
          label: product.label || product.trade_name || product.name,
          value: product.value || product.id,
          unit_name: product.unit?.name || product.unit_name,
        })),
      ) || []
    )
  }, [fertilizerProductsData])

  const totalAvailable = useMemo(
    () => ingredients.reduce((sum, ingredient) => sum + getAvailableKg(ingredient), 0),
    [ingredients],
  )
  const result = useMemo(
    () => calculateMixture(ingredients, target),
    [ingredients, target],
  )
  const hasTarget = getActiveNutrients(target).length > 0

  const updateIngredient = (id: string, patch: Partial<Ingredient>) => {
    setIngredients((current) =>
      current.map((ingredient) =>
        ingredient.id === id ? { ...ingredient, ...patch } : ingredient,
      ),
    )
  }

  // Thêm dòng phân mới lên đầu danh sách để người dùng nhập ngay dòng vừa thêm
  const addIngredient = () => {
    setIngredients((current) => [
      {
        id: `ingredient-${Date.now()}-${Math.random().toString(36).slice(2)}`,
        name: "",
        availableKg: 0,
        n: 0,
        p: 0,
        k: 0,
      },
      ...current,
    ])
  }

  const removeIngredient = (id: string) => {
    setIngredients((current) => current.filter((ingredient) => ingredient.id !== id))
  }

  const resetCalculator = () => {
    setTotalWeight(null)
    setTarget({ n: null, p: null, k: null })
    setIngredients(defaultIngredients)
  }

  const selectProduct = (
    ingredientId: string,
    value: string | number | (string | number)[],
    option: unknown,
  ) => {
    if (!value || Array.isArray(value)) {
      updateIngredient(ingredientId, {
        productId: undefined,
        productCode: undefined,
        unitName: undefined,
        name: "",
      })
      return
    }

    const selectedProduct = (Array.isArray(option) ? option[0] : option) as
      | FertilizerProductOption
      | undefined
    updateIngredient(ingredientId, {
      productId: Number(value),
      productCode: selectedProduct?.code,
      unitName: selectedProduct?.unit?.name || selectedProduct?.unit_name,
      name: String(selectedProduct?.label || selectedProduct?.trade_name || selectedProduct?.name || ""),
    })
  }

  const setTargetValue = (nutrient: NutrientKey, value: number | null) => {
    setTarget((current) => ({ ...current, [nutrient]: value }))
  }

  const resultRows = ingredients
    .map((ingredient) => ({
      ...ingredient,
      quantity: result?.quantities[ingredient.id] || 0,
    }))
    .filter((ingredient) => ingredient.quantity > 0.005)

  const renderIngredientBlock = (ingredient: Ingredient, index: number) => (
    <div
      key={ingredient.id}
      className="rounded-lg border border-gray-200 bg-gray-50 p-3 md:p-4"
    >
      <div className="mb-3 flex items-center justify-between gap-3">
        <Text strong>Loại phân {index + 1}</Text>
        <Button
          danger
          type="text"
          icon={<DeleteOutlined />}
          disabled={ingredients.length <= 1}
          onClick={() => removeIngredient(ingredient.id)}
        />
      </div>

      <Row gutter={[12, 12]}>
        <Col xs={24} md={12} xl={10}>
          <Text strong>Tên phân</Text>
          <ComboBox
            noFormItem
            value={ingredient.productId}
            data={fertilizerProductOptions}
            isLoading={isLoadingFertilizerProducts}
            isFetching={isFetchingFertilizerProducts}
            hasNextPage={hasNextPage}
            isFetchingNextPage={isFetchingNextPage}
            fetchNextPage={fetchNextPage}
            onSearch={setProductSearchTerm}
            onSelectionChange={(value, option) => selectProduct(ingredient.id, value, option)}
            placeholder="Chọn sản phẩm phân bón"
            className="fertilizer-product-select mt-2"
            style={{ width: "100%" }}
          />
        </Col>

        <Col xs={12} sm={8} md={6} xl={4}>
          <Text strong>Kg có sẵn</Text>
          <NumberSliderInput
            value={ingredient.availableKg}
            min={KG_RANGE.min}
            max={KG_RANGE.max}
            sliderMin={SLIDER_MIN}
            unit="kg"
            onChange={(value) => updateIngredient(ingredient.id, { availableKg: Number(value ?? 0) })}
          />
        </Col>

        {(["n", "p", "k"] as NutrientKey[]).map((nutrient) => (
          <Col xs={12} sm={8} md={6} xl={3} key={nutrient}>
            <Text strong>{nutrientLabels[nutrient]} %</Text>
            <NumberSliderInput
              value={ingredient[nutrient]}
              min={PERCENT_RANGE.min}
              max={PERCENT_RANGE.max}
              sliderMin={SLIDER_MIN}
              unit="%"
              onChange={(value) => updateIngredient(ingredient.id, { [nutrient]: Number(value ?? 0) })}
            />
          </Col>
        ))}
      </Row>
    </div>
  )

  return (
    <div className="p-2 md:p-6">
      <Space align="center" className="mb-4">
        <ExperimentOutlined className="text-emerald-600 text-2xl" />
        <Title level={4} className="!mb-0">
          Phối trộn phân
        </Title>
      </Space>

      <Row gutter={[16, 16]}>
        <Col xs={24} lg={8}>
          <Card bordered={false} className="shadow-sm h-full">
            <Title level={5}>Mục tiêu</Title>
            <Row gutter={[12, 12]}>
              <Col xs={12}>
                <Text strong>Số kg muốn trộn</Text>
                <NumberInput
                  min={0}
                  decimalScale={2}
                  value={totalWeight}
                  className="w-full mt-2"
                  addonAfter="kg"
                  onChange={setTotalWeight}
                />
              </Col>
              <Col xs={12}>
                <Text strong>Đạm</Text>
                <NumberInput
                  min={0}
                  max={100}
                  decimalScale={2}
                  value={target.n}
                  className="w-full mt-2"
                  addonAfter="%"
                  placeholder="Bỏ trống"
                  onChange={(value) => setTargetValue("n", value)}
                />
              </Col>
              <Col xs={12}>
                <Text strong>Lân</Text>
                <NumberInput
                  min={0}
                  max={100}
                  decimalScale={2}
                  value={target.p}
                  className="w-full mt-2"
                  addonAfter="%"
                  placeholder="Bỏ trống"
                  onChange={(value) => setTargetValue("p", value)}
                />
              </Col>
              <Col xs={12}>
                <Text strong>Kali</Text>
                <NumberInput
                  min={0}
                  max={100}
                  decimalScale={2}
                  value={target.k}
                  className="w-full mt-2"
                  addonAfter="%"
                  placeholder="Bỏ trống"
                  onChange={(value) => setTargetValue("k", value)}
                />
              </Col>
              <Col span={24}>
                <Text type="secondary">
                  Mục tiêu chỉ dùng để so sánh, không làm thay đổi tỷ lệ thực tế. Ô bỏ trống chỉ hiển thị tỷ lệ sau khi phối.
                </Text>
              </Col>
            </Row>

          </Card>
        </Col>

        <Col xs={24} lg={16}>
          <Card
            bordered={false}
            className="shadow-sm h-full"
            title="Thành phần bao phân"
            extra={
              <Space>
                <Tag color="green">Tổng {formatKg(totalAvailable)}</Tag>
                <Button icon={<ReloadOutlined />} onClick={resetCalculator}>
                  Làm mới
                </Button>
                <Button type="primary" icon={<PlusOutlined />} onClick={addIngredient}>
                  Thêm phân
                </Button>
              </Space>
            }
          >
            <div className="space-y-3">
              {ingredients.map((ingredient, index) => renderIngredientBlock(ingredient, index))}
            </div>
          </Card>
        </Col>

        <Col xs={24}>
          <Card bordered={false} className="shadow-sm">
            <div className="flex items-center justify-between flex-wrap gap-3 mb-4">
              <Title level={5} className="!mb-0">
                Kết quả
              </Title>
              {result && hasTarget && (
                <Tag color={result.type === "exact" ? "success" : "warning"}>
                  {result.type === "exact" ? "Đạt mục tiêu" : "Chưa đạt"}
                </Tag>
              )}
            </div>

            {!result ? (
              <Alert type="warning" showIcon message="Nhập số kg phân đã chọn để tính tỷ lệ thực tế." />
            ) : (
              <>
                <Alert
                  type={hasTarget ? (result.type === "exact" ? "success" : "warning") : "info"}
                  showIcon
                  message={result.message}
                />

                <div className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-4">
                  <div className="rounded-lg bg-emerald-50 p-4">
                    <p className="text-sm font-bold text-emerald-700">Tổng phân đã phối</p>
                    <p className="mt-1 text-3xl font-black text-emerald-700">{formatViDecimal(totalAvailable)} kg</p>
                    <p className="mt-2 text-sm font-medium text-emerald-700/80">Tổng kg từ các loại phân đã nhập</p>
                  </div>
                  {(["n", "p", "k"] as NutrientKey[]).map((nutrient) => {
                    const hasNutrientTarget = target[nutrient] !== null
                    const isOff = hasNutrientTarget && Math.abs(result.errors[nutrient]) > 0.05

                    return (
                      <div key={nutrient} className="rounded-lg bg-gray-50 p-4">
                        <p className="text-sm font-bold text-gray-500">{nutrientLabels[nutrient]} thực tế</p>
                        <p className={`mt-1 text-3xl font-black ${isOff ? "text-red-600" : "text-emerald-700"}`}>
                          {formatPercent(result.actual[nutrient])}
                        </p>
                        {hasNutrientTarget ? (
                          <p className="mt-2 text-sm font-medium text-gray-500">
                            Mục tiêu {formatPercent(target[nutrient] || 0)}
                          </p>
                        ) : null}
                        <p className="mt-1 text-sm font-medium text-gray-500">
                          Có {formatViDecimal(result.nutrientKg[nutrient])} kg {nutrientLabels[nutrient].toLowerCase()}
                        </p>
                      </div>
                    )
                  })}
                </div>

                <Divider />

                <Table
                  rowKey="id"
                  dataSource={resultRows}
                  pagination={false}
                  size="middle"
                  columns={[
                    {
                      title: "Loại phân",
                      dataIndex: "name",
                      render: (name: string) => (
                        <div>
                          <Text strong>{name}</Text>
                        </div>
                      ),
                    },
                    {
                      title: "Kg đã chọn",
                      dataIndex: "quantity",
                      align: "right" as const,
                      render: (quantity: number) => (
                        <Text strong className="text-emerald-700">
                          {formatKg(quantity)}
                        </Text>
                      ),
                    },
                  ]}
                />

                {hasTarget && result.type === "approximate" && (
                  <Alert
                    className="mt-4"
                    type="info"
                    showIcon
                    icon={<CalculatorOutlined />}
                    message="Mục tiêu chỉ dùng để so sánh. Muốn đổi tỷ lệ thực tế, hãy đổi kg hoặc thành phần của các loại phân đã chọn."
                  />
                )}
              </>
            )}
          </Card>
        </Col>
      </Row>
    </div>
  )
}

export default FertilizerCalculator
