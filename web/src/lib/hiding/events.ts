// "Something about the hidden items changed": a "hiding" event (any tab; `client` names it) or a
// "change" with hidden_changed. The open Hidden files dialog listens to refetch its rows.

import { createEmitter } from "@/lib/store/create-store";

const hiddenChanged = createEmitter<[client: string | null]>();

export function emitHiddenChanged(client: string | null = null) {
  hiddenChanged.emit(client);
}

export const onHiddenChanged = hiddenChanged.subscribe;
