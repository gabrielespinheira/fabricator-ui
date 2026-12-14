import {
  CreditCardIcon,
  PackageIcon,
  ShoppingBagIcon,
  TruckIcon,
} from "lucide-react"

import {
  Stepper,
  StepperContent,
  StepperIndicator,
  StepperItem,
  StepperTitle,
} from "@/styles/base-fabricator/ui/stepper"

const STEPS = [
  { title: "Cart", icon: <ShoppingBagIcon /> },
  { title: "Shipping", icon: <TruckIcon /> },
  { title: "Payment", icon: <CreditCardIcon /> },
  { title: "Delivered", icon: <PackageIcon /> },
]

export function StepperIcons() {
  return (
    <Stepper value={3} aria-label="Order" className="max-w-2xl">
      {STEPS.map((item, index) => (
        <StepperItem key={item.title} step={index + 1}>
          <StepperIndicator>{item.icon}</StepperIndicator>
          <StepperContent>
            <StepperTitle>{item.title}</StepperTitle>
          </StepperContent>
        </StepperItem>
      ))}
    </Stepper>
  )
}
