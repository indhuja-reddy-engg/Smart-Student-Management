import { cn } from '../../lib/cn';

/**
 * Compose a table from its parts:
 * <Table>
 *   <THead><Tr><Th>Name</Th></Tr></THead>
 *   <TBody><Tr><Td>...</Td></Tr></TBody>
 * </Table>
 * The wrapper scrolls sideways on small screens instead of breaking the layout.
 */
export function Table({ className, children, ...props }) {
  return (
    <div className="w-full overflow-x-auto">
      <table
        className={cn('w-full border-collapse text-left text-sm', className)}
        {...props}
      >
        {children}
      </table>
    </div>
  );
}

export function THead({ className, children, ...props }) {
  return (
    <thead className={cn('bg-slate-50/80', className)} {...props}>
      {children}
    </thead>
  );
}

export function TBody({ className, children, ...props }) {
  return (
    <tbody className={cn('divide-y divide-line', className)} {...props}>
      {children}
    </tbody>
  );
}

export function Tr({ className, children, ...props }) {
  return (
    <tr className={cn('transition-colors hover:bg-slate-50/70', className)} {...props}>
      {children}
    </tr>
  );
}

const alignments = {
  left: 'text-left',
  center: 'text-center',
  right: 'text-right',
};

export function Th({ className, align = 'left', children, ...props }) {
  return (
    <th
      scope="col"
      className={cn(
        'whitespace-nowrap border-b border-line px-5 py-3 text-xs font-semibold uppercase tracking-wide text-slate-500',
        alignments[align],
        className
      )}
      {...props}
    >
      {children}
    </th>
  );
}

export function Td({ className, align = 'left', children, ...props }) {
  return (
    <td
      className={cn(
        'whitespace-nowrap px-5 py-3.5 text-slate-700',
        alignments[align],
        className
      )}
      {...props}
    >
      {children}
    </td>
  );
}

/** Shown when a table has no rows. */
export function TableEmpty({ colSpan = 1, children }) {
  return (
    <tr>
      <td colSpan={colSpan} className="px-5 py-10 text-center text-sm text-muted">
        {children || 'No records found.'}
      </td>
    </tr>
  );
}
