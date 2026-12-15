import {
  Table,
  TableBody,
  TableCell,
  TableFooter,
  TableHead,
  TableHeader,
  TableRow,
} from "@/styles/base-fabricator/ui/table"

const entries = [
  { account: "Revenue", q3: "$412,800", q4: "$468,250", change: "+13.4%" },
  { account: "Cost of sales", q3: "$118,400", q4: "$129,900", change: "+9.7%" },
  { account: "Payroll", q3: "$186,000", q4: "$192,500", change: "+3.5%" },
  { account: "Software", q3: "$24,350", q4: "$22,180", change: "−8.9%" },
]

export function TableLined() {
  return (
    <Table variant="lined">
      <TableHeader>
        <TableRow>
          <TableHead>Account</TableHead>
          <TableHead className="text-end">Q3</TableHead>
          <TableHead className="text-end">Q4</TableHead>
          <TableHead className="text-end">Change</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {entries.map((entry) => (
          <TableRow key={entry.account}>
            <TableCell className="font-medium text-foreground">
              {entry.account}
            </TableCell>
            <TableCell className="text-end">{entry.q3}</TableCell>
            <TableCell className="text-end">{entry.q4}</TableCell>
            <TableCell className="text-end">{entry.change}</TableCell>
          </TableRow>
        ))}
      </TableBody>
      <TableFooter>
        <TableRow>
          <TableCell>Operating income</TableCell>
          <TableCell className="text-end">$84,050</TableCell>
          <TableCell className="text-end">$123,670</TableCell>
          <TableCell className="text-end">+47.1%</TableCell>
        </TableRow>
      </TableFooter>
    </Table>
  )
}
