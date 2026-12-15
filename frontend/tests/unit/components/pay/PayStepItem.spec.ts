import { mount } from '@vue/test-utils';
import { describe, expect, it } from 'vitest';
import { defineComponent, h, nextTick, ref } from 'vue';
import PayStepItem from '@/components/pay/PayStepItem.vue';
import { Accordion } from '@/components/ui/accordion';
import css from '@/styles.css?raw';

type Props = {
  value: 'delivery' | 'card' | 'review';
  number: number;
  title: string;
  state: 'open' | 'done' | 'locked';
  summary: string;
};

function render(props: Props, open = 'card') {
  const Host = defineComponent({
    render: () =>
      h(Accordion, { type: 'single', modelValue: open }, () =>
        h(PayStepItem, props, { default: () => h('p', { id: 'inside' }, 'contenido') }),
      ),
  });
  return mount(Host, { attachTo: document.body });
}

describe('PayStepItem', () => {
  it('opens the current step and shows its content', () => {
    const wrapper = render({
      value: 'card',
      number: 2,
      title: 'Tarjeta',
      state: 'open',
      summary: '',
    });
    const item = wrapper.get('[data-testid="step-card"]');
    expect(item.attributes('data-state')).toBe('open');
    expect(item.find('button[disabled]').exists()).toBe(false);
    expect(wrapper.text()).toContain('Tarjeta');
    expect(wrapper.find('#inside').exists()).toBe(true);
    expect(wrapper.find('[data-testid="edit-card"]').exists()).toBe(false);
    wrapper.unmount();
  });

  it('locks a future step', () => {
    const wrapper = render(
      { value: 'review', number: 3, title: 'Revisar y pagar', state: 'locked', summary: '' },
      'card',
    );
    const item = wrapper.get('[data-testid="step-review"]');
    expect(item.attributes('aria-disabled')).toBeUndefined();
    expect(item.get('button').attributes('disabled')).toBeDefined();
    expect(item.attributes('data-state')).toBe('closed');
    expect(wrapper.find('#inside').exists()).toBe(false);
    wrapper.unmount();
  });

  it('shows the summary of a done step and emits edit', async () => {
    const wrapper = render(
      { value: 'delivery', number: 1, title: 'Entrega', state: 'done', summary: 'Calle 1, Bogotá' },
      'card',
    );
    expect(wrapper.text()).toContain('Calle 1, Bogotá');
    expect(wrapper.find('#inside').exists()).toBe(false);
    const edit = wrapper.get('[data-testid="edit-delivery"]');
    expect(edit.text()).toBe('Editar');
    expect(edit.attributes('aria-label')).toBe('Editar entrega');
    expect(wrapper.get('[data-testid="step-delivery"]').find('svg').exists()).toBe(false);
    await edit.trigger('click');
    expect(wrapper.findComponent(PayStepItem).emitted('edit')).toHaveLength(1);
    wrapper.unmount();
  });

  it('fades the content in and out with the height, within 200 ms, by opacity alone', () => {
    const wrapper = render({
      value: 'card',
      number: 2,
      title: 'Tarjeta',
      state: 'open',
      summary: '',
    });
    const content = wrapper.get('#inside').element.parentElement;
    expect(content?.parentElement?.getAttribute('data-slot')).toBe('accordion-content');
    const classes = [...(content?.classList ?? [])];
    expect(classes).toEqual(
      expect.arrayContaining([
        'in-data-[state=open]:animate-opacity-in',
        'in-data-[state=closed]:animate-opacity-out',
        'motion-reduce:animate-none!',
      ]),
    );
    expect(
      classes.filter((name) => /animate-(in|out)$|fade-|zoom-|slide-|blur/.test(name)),
    ).toEqual([]);
    wrapper.unmount();
  });

  it('animates nothing but opacity, so the fixed action bar is never clipped', () => {
    for (const name of ['opacity-in', 'opacity-out']) {
      const token = new RegExp(`--animate-${name}:\\s*${name}\\s+(\\d+)ms`).exec(css);
      expect(Number(token?.[1]), name).toBeLessThanOrEqual(200);
      const frames = new RegExp(`@keyframes ${name}\\s*\\{([\\s\\S]*?\\})\\s*\\}`).exec(css);
      const properties = [...(frames?.[1] ?? '').matchAll(/([a-z-]+)\s*:/g)].map(
        (match) => match[1],
      );
      expect(properties.length, name).toBeGreaterThan(0);
      expect(new Set(properties), name).toEqual(new Set(['opacity']));
    }
  });

  it('does not move when the user prefers reduced motion', () => {
    const wrapper = render({
      value: 'card',
      number: 2,
      title: 'Tarjeta',
      state: 'open',
      summary: '',
    });
    expect(wrapper.get('[data-testid="step-card"]').classes().join(' ')).toContain(
      'motion-reduce:animate-none',
    );
    wrapper.unmount();
  });

  it('takes the focus to its trigger when it becomes the open step, never on mount', async () => {
    const props = ref<Props>({
      value: 'card',
      number: 2,
      title: 'Tarjeta',
      state: 'open',
      summary: '',
    });
    const open = ref('card');
    const Host = defineComponent({
      render: () =>
        h(Accordion, { type: 'single', modelValue: open.value }, () =>
          h(PayStepItem, props.value, { default: () => h('p', 'contenido') }),
        ),
    });
    const wrapper = mount(Host, { attachTo: document.body });
    await nextTick();
    expect(document.activeElement).toBe(document.body);
    props.value = { ...props.value, state: 'done' };
    open.value = 'review';
    await nextTick();
    await nextTick();
    expect(document.activeElement).toBe(document.body);
    props.value = { ...props.value, state: 'open' };
    open.value = 'card';
    await nextTick();
    await nextTick();
    expect(document.activeElement).toBe(wrapper.get('[data-slot="accordion-trigger"]').element);
    wrapper.unmount();
  });
});
