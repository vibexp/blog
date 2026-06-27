import { Button } from '@/components/ui/button'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'

/**
 * Throwaway verification island for issue #1392. Exercises the ported shadcn
 * Button + Card against the brand tokens (neutral palette, radius, Inter font)
 * so the design-system foundation can be eyeballed in both light and dark. A
 * later issue replaces this with the real blog UI.
 */
export function DesignSystemPreview() {
  return (
    <Card className="max-w-md">
      <CardHeader>
        <CardTitle>Design system check</CardTitle>
        <CardDescription>
          Neutral palette, rounded radius, and the Inter typeface, all driven by
          the OKLCH token set.
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-wrap gap-3">
        <Button variant="default">Default</Button>
        <Button variant="outline">Outline</Button>
        <Button variant="secondary">Secondary</Button>
      </CardContent>
    </Card>
  )
}
