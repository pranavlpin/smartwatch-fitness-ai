'use client';

import { Sheet, SheetContent } from '@/components/ui/sheet';
import { Sidebar } from './sidebar';

export interface MobileNavProps {
  readonly isOpen: boolean;
  readonly onClose: () => void;
}

export function MobileNav({ isOpen, onClose }: MobileNavProps): React.ReactElement {
  return (
    <Sheet open={isOpen} onOpenChange={onClose}>
      <SheetContent side="left" className="w-64 p-0">
        <Sidebar />
      </SheetContent>
    </Sheet>
  );
}
