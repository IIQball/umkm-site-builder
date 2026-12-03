<script lang="ts">
  import { slide } from "svelte/transition";
  import { cubicOut } from "svelte/easing";
  import Button from "@/components/ui/Button.svelte";
  import { formatDate } from "@/lib/utils/format";
  import {
    getNotificationIcon,
    getNotificationLink,
    isLongNotificationMessage,
    type AppNotificationItem,
  } from "./notification.helpers";

  export let notif: AppNotificationItem;
  export let userRole: string | undefined = undefined;
  export let isExpanded: boolean = false;
  export let onMarkRead: (id?: string, isRead?: boolean) => void = () => {};
  export let onToggleExpand: (id: string) => void = () => {};
  export let onRequestDelete: (id: string | null) => void = () => {};

  $: isLong = isLongNotificationMessage(notif.message);
  $: descId = `notif-desc-${notif.id}`;
</script>

<div out:slide={{ duration: 180, easing: cubicOut }}>
  <div
    class="flex items-start gap-3 px-3.5 sm:px-4 py-3 hover:bg-nested transition-colors group {notif.isRead ? '' : 'bg-primary/5'}"
  >
    <div class="w-8 h-8 rounded-xl bg-primary/10 text-primary flex items-center justify-center shrink-0 mt-0.5">
      <span class="material-symbols-outlined text-[16px]">
        {getNotificationIcon(notif.type, notif.metadata?.reason)}
      </span>
    </div>
    <div class="flex-1 min-w-0">
      <a
        href={getNotificationLink(notif, userRole)}
        on:click={() => onMarkRead(notif.id, notif.isRead)}
        class="flex items-start justify-between gap-2 focus-visible:outline-none focus-visible:underline"
      >
        <p class="text-xs sm:text-[13px] {notif.isRead ? 'font-medium text-secondary' : 'font-bold text-main'} leading-snug whitespace-normal break-words">
          {notif.title}
        </p>
        {#if !notif.isRead}
          <span class="w-2 h-2 rounded-full bg-primary shrink-0 mt-1.5"></span>
        {/if}
      </a>
      {#if notif.message}
        <p
          id={descId}
          class="text-[11.5px] leading-relaxed {notif.isRead ? 'text-muted' : 'text-secondary'} whitespace-normal break-words mt-1 {isLong && !isExpanded ? 'line-clamp-2' : ''}"
        >
          {notif.message}
        </p>
      {/if}
      {#if isLong}
        <button
          type="button"
          aria-expanded={isExpanded}
          aria-controls={descId}
          on:click|stopPropagation={() => onToggleExpand(notif.id)}
          class="mt-1 inline-flex items-center gap-0.5 text-[11px] font-semibold text-primary hover:underline cursor-pointer"
        >
          <span>{isExpanded ? "Tutup" : "Selengkapnya"}</span>
        </button>
      {/if}
      <p class="text-2xs text-muted/70 mt-1">
        {formatDate(notif.createdAt, { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}
      </p>
    </div>
    <Button
      variant="ghost"
      size="icon"
      class="opacity-0 group-hover:opacity-100 focus-visible:opacity-100 transition-opacity w-7 h-7 min-w-[28px] min-h-[28px] rounded-lg hover:bg-error/10 text-muted hover:text-error shrink-0"
      on:click={(e) => {
        e.detail?.preventDefault?.();
        e.detail?.stopPropagation?.();
        onRequestDelete(notif.id ?? null);
      }}
      title="Hapus notifikasi"
    >
      <span class="material-symbols-outlined text-[15px]">delete</span>
    </Button>
  </div>
</div>
