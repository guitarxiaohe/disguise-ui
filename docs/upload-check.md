<script setup>
import { ref, shallowRef } from 'vue';
import { setupDisguise } from '../src/setup';
import RichTextEditor from '../src/components/rich-text-editor/index.vue';
const html = ref('<p>商品详情图片上传</p>');
const request = shallowRef();
setupDisguise({ uploadFile: (file, options) => new Promise((resolve, reject) => { request.value = { file, options, resolve, reject }; }) });
function progress() { request.value?.options.onProgress(56); }
function finish() { const current = request.value; request.value = undefined; current?.resolve({url: URL.createObjectURL(current.file)}); }
function fail() { const current = request.value; request.value = undefined; current?.reject(new Error('网络异常，请重新上传')); }
</script>

# 富文本图片上传

在图片按钮上方显示每个文件的上传状态与进度。

<div style="height:240px"></div>
<RichTextEditor v-model="html" />
<div style="display:flex;gap:16px;margin-top:24px">
<button @click="progress">设置进度 56%</button>
<button @click="finish">上传成功</button>
<button @click="fail">上传失败</button>
</div>
