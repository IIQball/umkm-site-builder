import tailwindcss from 'tailwindcss';
import autoprefixer from 'autoprefixer';

const stripLayoutTransition = () => ({
  postcssPlugin: 'strip-layout-transition',
  Rule(rule) {
    if (rule.selector && rule.selector.includes('transition-\\[width\\]')) {
      rule.remove();
    }
  },
  Declaration(decl) {
    if (decl.prop === 'transition-property' && decl.value === 'width') {
      decl.remove();
    }
  },
  OnceExit(root) {
    if (!root.source) return;
    root.walkDecls((decl) => {
      if (!decl.source?.input?.file) {
        decl.source = root.source;
      }
    });
  },
});
stripLayoutTransition.postcss = true;

export default {
  plugins: [
    tailwindcss(),
    autoprefixer(),
    stripLayoutTransition(),
  ],
};
