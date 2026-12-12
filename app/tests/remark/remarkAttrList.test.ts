import { describe, expect, it } from 'vite-plus/test';
import type { MnImage, MnLink, MnRoot } from '~/types/mdast';
import remarkAttrList from '~/utils/remark/remarkAttrList';

describe('remarkAttrList', () => {
  it('attaches download filename to preceding link', () => {
    const tree: MnRoot = {
      type: 'root',
      children: [
        {
          type: 'paragraph',
          children: [
            {
              type: 'link',
              title: null,
              url: '/assets/doc/a.png',
              children: [{ type: 'text', value: '下载' }],
            } satisfies MnLink,
            {
              type: 'text',
              value: '{:download="校徽_蓝色_1024x1024.png"} - ',
            },
            { type: 'inlineCode', value: '1024x1024' },
          ],
        },
      ],
    };

    remarkAttrList()(tree);

    const para = tree.children?.[0];
    expect(para).toMatchObject({
      type: 'paragraph',
      children: [
        {
          type: 'link',
          download: '校徽_蓝色_1024x1024.png',
        },
        { type: 'text', value: ' - ' },
        { type: 'inlineCode', value: '1024x1024' },
      ],
    });
  });

  it('attaches class to preceding image', () => {
    const image: MnImage = {
      type: 'image',
      url: '/assets/doc/a.svg',
      alt: 'preview',
    };
    const tree: MnRoot = {
      type: 'root',
      children: [
        {
          type: 'paragraph',
          children: [image, { type: 'text', value: '{.cqu-logo}' }],
        },
      ],
    };

    remarkAttrList()(tree);

    expect(image.className).toBeUndefined();
    expect(tree.children?.[0]).toMatchObject({
      type: 'paragraph',
      children: [{ type: 'image', className: 'cqu-logo' }],
    });
  });

  it('marks an image as previewable with {:preview} without mutating source nodes', () => {
    const image: MnImage = {
      type: 'image',
      url: '/assets/doc/evidence.webp',
      alt: '证据',
    };
    const tree: MnRoot = {
      type: 'root',
      children: [
        {
          type: 'paragraph',
          children: [image, { type: 'text', value: '{:preview}' }],
        },
      ],
    };

    remarkAttrList()(tree);

    expect(image.preview).toBeUndefined();
    expect(tree.children?.[0]).toMatchObject({
      type: 'paragraph',
      children: [{ type: 'image', preview: true }],
    });
  });

  it('attaches #id and id= attributes to links and images', () => {
    const tree: MnRoot = {
      type: 'root',
      children: [
        {
          type: 'paragraph',
          children: [
            {
              type: 'link',
              title: null,
              url: '#top',
              children: [{ type: 'text', value: '回顶' }],
            } satisfies MnLink,
            { type: 'text', value: '{#back-top}' },
          ],
        },
      ],
    };

    remarkAttrList()(tree);

    expect(tree.children?.[0]).toMatchObject({
      type: 'paragraph',
      children: [{ type: 'link', id: 'back-top' }],
    });
  });
});
