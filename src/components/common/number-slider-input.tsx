import React from "react"
import { Slider } from "antd"
import NumberInput from "./number-input"

/**
 * Ô nhập số kèm thanh trượt dùng chung.
 * Dùng khi cần nhập nhanh một giá trị số (kg, %, số lượng...) vừa bằng bàn phím vừa bằng thanh trượt.
 * Lưu ý: `min` là giá trị nhỏ nhất cho phép NHẬP (mặc định 0 nên xóa về 0 được),
 * còn `sliderMin` là giá trị nhỏ nhất của thanh trượt (thường là 1 để kéo là có giá trị).
 */
export interface NumberSliderInputProps {
  value: number | null | undefined
  onChange: (value: number | null) => void
  /** Giá trị nhỏ nhất cho phép nhập, mặc định 0 */
  min?: number
  /** Giá trị lớn nhất cho phép nhập */
  max?: number
  /** Giá trị nhỏ nhất của thanh trượt, mặc định bằng `min` */
  sliderMin?: number
  /** Bước nhảy của thanh trượt */
  sliderStep?: number
  /** Đơn vị hiển thị sau ô nhập (kg, %, ...) */
  unit?: string
  /** Số chữ số thập phân cho phép nhập */
  decimalScale?: number
  disabled?: boolean
  className?: string
}

const NumberSliderInput: React.FC<NumberSliderInputProps> = ({
  value,
  onChange,
  min = 0,
  max,
  sliderMin,
  sliderStep = 1,
  unit,
  decimalScale = 2,
  disabled = false,
  className,
}) => {
  const sliderMinValue = sliderMin ?? min
  const sliderMaxValue = max ?? sliderMinValue + 100

  // Kẹp giá trị hiển thị trên thanh trượt vào đúng khoảng của Slider (Ant Slider không nhận giá trị ngoài khoảng)
  const numericValue = Number(value ?? 0)
  const sliderValue = Math.min(
    sliderMaxValue,
    Math.max(sliderMinValue, Number.isFinite(numericValue) ? numericValue : sliderMinValue),
  )

  return (
    <div className={className}>
      <NumberInput
        value={value ?? null}
        onChange={onChange}
        min={min}
        max={max}
        decimalScale={decimalScale}
        disabled={disabled}
        addonAfter={unit}
        className='w-full mt-2'
      />
      <Slider
        className='mt-2 mb-0'
        min={sliderMinValue}
        max={sliderMaxValue}
        step={sliderStep}
        value={sliderValue}
        disabled={disabled}
        onChange={(sliderValue) => onChange(Number(sliderValue))}
      />
      <div className='flex justify-between text-[11px] font-semibold text-gray-400'>
        <span>
          {sliderMinValue}
          {unit ? ` ${unit}` : ""}
        </span>
        <span>
          {sliderMaxValue}
          {unit ? ` ${unit}` : ""}
        </span>
      </div>
    </div>
  )
}

export default NumberSliderInput
