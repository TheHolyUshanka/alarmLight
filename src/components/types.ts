import type { ReactNode } from 'react';

/** Same signature as React Navigation's `tabBarIcon`, so icons can be shared between both. */
export type RenderIcon = (props: { color: string; size: number }) => ReactNode;
