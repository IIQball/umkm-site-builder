<script lang="ts">
  import type { TemplateSection } from '@/schemas';
  import { Button } from '@/components/ui';
  import { editorStore } from '../stores/editorStore';
  import { getAvailableNodeOptions } from './addNode.helpers';

  export let section: TemplateSection;
  export let onClose: () => void;

  const addNode = (nodeType: string) => {
    editorStore.addNode(section.id, nodeType);
    onClose();
  };

  $: nodeOptions = getAvailableNodeOptions(section);
</script>

{#if nodeOptions.length > 0}
  <div class="mt-1 p-1 bg-card border border-light rounded-lg shadow-xl space-y-0.5 z-40 text-main min-w-[160px]" style="background-color: var(--color-card-base, #ffffff);">
    {#each nodeOptions as opt}
      <Button
        type="button"
        variant="ghost"
        size="xs"
        on:click={() => addNode(opt.type)}
        class="!w-full !justify-start !text-[10px] !h-auto !min-h-0 !py-1 !px-2 rounded hover:bg-primary/10 hover:text-primary font-normal"
      >
        {opt.label}
      </Button>
    {/each}
  </div>
{/if}
