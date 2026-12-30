<script setup lang="ts">
import { ref } from 'vue';

import { RichTextEditor } from 'disguise-ui';

const html = ref(
  `<div style="max-width: 900px; margin: 0 auto; color: #202631; font-family: Arial,Helvetica,sans-serif; line-height: 1.7;">
<div style="padding: 24px; background: #202631; color: #ffffff; border-top: 6px solid #ffc320;">
<p style="margin: 0 0 6px; color: #ffc320; font-size: 13px; letter-spacing: 1px;">SP17 系列 · 选型指南</p>
<h2 style="margin: 0 0 10px; font-size: 26px;"><strong>SP17 圆形连接器（IP68）</strong></h2>
<p style="margin: 0; color: #e6e9ef; font-size: 16px;">螺纹耦合的电缆连接器与面板插座，覆盖供电与信号两种用途，按外形、芯数与线径范围选型。</p>
</div>
<div style="padding: 18px 0;">
<img style="display: block; width: 100%; max-width: 100%; height: auto;" src="/scenario/01-overview.svg" alt="SP17 系列总览：电缆型与面板型" />
</div>
<div style="margin: 8px 0; padding: 22px; background: #f4f6f8;">
<h3 style="margin: 0 0 14px; font-size: 22px;"><strong>插合与密封</strong></h3>
<h4 style="margin: 0 0 8px; padding-left: 12px; border-left: 5px solid #ffc320; font-size: 18px;"><strong>螺纹耦合</strong></h4>
<p style="margin: 0 0 16px;">对准内芯后推入并拧紧耦合圈；电缆密封件按线缆实际外径分档，第一档 5–8 mm，第二档 6–10 mm。</p>
<img style="display: block; width: 100%; max-width: 100%; height: auto;" src="/scenario/02-coupling.svg" alt="SP17 螺纹耦合与密封结构" />
</div>
<div style="margin: 8px 0; padding: 22px; border: 1px solid #e2e6eb;">
<h4 style="margin: 0 0 8px; padding-left: 12px; border-left: 5px solid #ffc320; font-size: 18px;"><strong>四种常见外形</strong></h4>
<p style="margin: 0 0 16px;">SP1710 为电缆型，SP1711C 为直线电缆型；面板安装对比 SP1712（后螺母）与 SP1715（前螺母）。</p>
<img style="display: block; width: 100%; max-width: 100%; height: auto;" src="/scenario/04-formats.svg" alt="SP17 连接器外形对比" />
</div>
<div style="margin: 8px 0; padding: 22px; background: #f4f6f8;">
<h3 style="margin: 0 0 14px; font-size: 22px;"><strong>技术参数</strong></h3>
<table style="width: 100%; border-collapse: collapse;">
<tbody>
<tr><th style="padding: 8px 10px; border: 1px solid #d7dde5; background: #ffffff; text-align: left;">项目</th><th style="padding: 8px 10px; border: 1px solid #d7dde5; background: #ffffff; text-align: left;">取值</th></tr>
<tr><td style="padding: 8px 10px; border: 1px solid #d7dde5;">外壳材质</td><td style="padding: 8px 10px; border: 1px solid #d7dde5;">PA66 / 锌合金镀镍</td></tr>
<tr><td style="padding: 8px 10px; border: 1px solid #d7dde5;">防护等级</td><td style="padding: 8px 10px; border: 1px solid #d7dde5;">IP68（插合状态）</td></tr>
<tr><td style="padding: 8px 10px; border: 1px solid #d7dde5;">额定电流</td><td style="padding: 8px 10px; border: 1px solid #d7dde5;">单芯 50 A，多芯按排列递减</td></tr>
<tr><td style="padding: 8px 10px; border: 1px solid #d7dde5;">工作温度</td><td style="padding: 8px 10px; border: 1px solid #d7dde5;">-55 ℃ 至 125 ℃</td></tr>
</tbody>
</table>
<p style="margin: 16px 0 0; padding: 12px 14px; background: #fff5d6; font-size: 15px;"><strong>选型提醒：</strong>仅凭芯数无法确定额定值，还需核对插入形式（P 公头 / S 母头）、端接方式与电缆夹紧范围。完整清单见 <a href="/test.pdf" target="_blank" rel="noopener">规格书 PDF</a>。</p>
</div>
</div>`,
);
</script>

<template>
  <RichTextEditor v-model="html" />
</template>
