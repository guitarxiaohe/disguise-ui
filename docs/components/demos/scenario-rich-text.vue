<script setup lang="ts">
import { markRaw, ref } from 'vue';

import { MagicStick } from '@element-plus/icons-vue';
import { ElButton, ElMessage, ElSwitch } from 'element-plus';
import { RichTextEditor } from 'disguise-ui';

import {
  SCENARIO_PHOTO_A,
  SCENARIO_PHOTO_B,
} from '../../.vitepress/scenario/data';
import { ScenarioWordCountTool } from './scenario-widgets';

const editorRef = ref<InstanceType<typeof RichTextEditor>>();
const editable = ref(true);
const html = ref(
  `<p>SP17 系列圆形连接器，<strong>额定电流 50A</strong>，耐压 600V。</p>
<ul><li>IP68 防护，-55℃ 至 125℃</li><li>镀金触点，插拔寿命 1000 次</li></ul>
<p><img src="${SCENARIO_PHOTO_A}" alt="SP17 外观"></p>`,
);

const tools = [
  {
    key: 'insertSpecTable',
    label: '插入规格表',
    icon: markRaw(MagicStick),
    order: 10,
    // visible / disabled 支持函数形态，能读到编辑器上下文
    visible: ({ editable: canEdit }) => canEdit,
    disabled: ({ value }) => value.includes('<table'),
    onClick: ({ getValue, updateValue }) => {
      const table = `<table><tbody><tr><th>参数</th><th>数值</th></tr><tr><td>额定电流</td><td>50A</td></tr><tr><td>耐压</td><td>600V</td></tr></tbody></table>`;
      updateValue(`${getValue()}${table}`);
      ElMessage.success('已插入规格表');
    },
  },
  {
    key: 'insertPhoto',
    label: '插入示例图',
    order: 20,
    onClick: ({ getValue, updateValue }) => {
      updateValue(
        `${getValue()}<p><img src="${SCENARIO_PHOTO_B}" alt="耦合件"></p>`,
      );
    },
  },
  {
    key: 'wordCount',
    label: '字数统计',
    component: markRaw(ScenarioWordCountTool),
    order: 30,
    props: { title: '统计正文字数' },
  },
];

function inspectEditor() {
  const editor = editorRef.value?.editor;
  if (!editor) {
    ElMessage.warning('editor 实例尚未就绪');
    return;
  }
  ElMessage.success(`editor 可用，正文 ${editor.getText().length} 字`);
}

function clearFormat() {
  editorRef.value?.clearFormat();
}
</script>

<template>
  <div class="scenario-rich-text">
    <p class="scenario-rich-text__desc">
      工具栏末尾追加的自定义工具走 <code>rich-text-tools</code> 数组：给
      <code>onClick</code> 渲染成按钮，给
      <code>component</code> 直接渲染组件（收到 <code>context</code> 与
      <code>disabled</code>）。 按钮的 <code>visible</code> /
      <code>disabled</code> 可写成函数读取当前上下文。
    </p>

    <div class="scenario-rich-text__row">
      <ElSwitch v-model="editable" size="small" /> 可编辑
      <ElButton size="small" @click="clearFormat">clearFormat()</ElButton>
      <ElButton size="small" @click="inspectEditor">ref.editor</ElButton>
      <ElButton size="small" @click="html = ''">清空内容</ElButton>
    </div>

    <RichTextEditor
      ref="editorRef"
      v-model="html"
      :editable="editable"
      max-height="320px"
      placeholder="支持标题、列表、链接、图片；图片可拖拽缩放"
      :rich-text-tools="tools"
    />

    <p class="scenario-rich-text__note">
      图片交互：选中图片后可拖拽四角缩放、在工具栏里精确填写宽高。<strong
        >上传中的图片会显示进度，失败的图片保留在原位并提供「重试 /
        删除」</strong
      >。本示例的 mock 上传在文件名以
      <code>fail</code> 开头时必定失败——用它可以直接看到失败态与重试按钮。
    </p>

    <details class="scenario-rich-text__source">
      <summary>当前 v-model 的 HTML</summary>
      <pre>{{ html }}</pre>
    </details>
  </div>
</template>

<style scoped>
.scenario-rich-text__desc {
  margin: 0 0 12px;
  font-size: 13px;
  line-height: 1.7;
  color: var(--color-text-secondary, #6b7280);
}

.scenario-rich-text__row {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
  align-items: center;
  margin-bottom: 12px;
  font-size: 13px;
}

.scenario-rich-text__note {
  margin: 12px 0;
  font-size: 13px;
  line-height: 1.7;
  color: var(--color-text-secondary, #6b7280);
}

.scenario-rich-text__source {
  font-size: 12px;
}

.scenario-rich-text__source pre {
  max-height: 200px;
  padding: 10px 12px;
  overflow: auto;
  background: var(--el-fill-color-light, #f5f7fa);
  border-radius: 6px;
}
</style>
