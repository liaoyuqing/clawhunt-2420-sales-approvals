/**
 * Fictional seed data for the quotation approval center.
 *
 * Every company, person and phone-shaped value below is invented. No real
 * person or company is represented. Money is integer 分 (cents).
 *
 * Time is expressed RELATIVE to a server clock passed in by the mock layer so
 * that the "已等待时长" buckets are stable for screenshots and tests:
 *
 *   AP-2026-0421  submitted  -61.0h  -> RED    (> 48h)  pending-tab row 1
 *   AP-2026-0418  submitted   -7.5h  -> normal           pending-tab
 *   AP-2026-0417  submitted  -30.0h  -> ORANGE (> 24h)   pending-tab (escalated route)
 *   AP-2026-0416  submitted  -49.5h  -> RED    (> 48h)   pending-tab row
 *   AP-2026-0415  submitted  -12.0h  -> normal           pending-tab
 *   AP-2026-0411  submitted  -36.0h  -> ORANGE           initiated-tab (mine, pending)
 *   AP-2026-0409  processed  -120h   -> approved         processed-tab
 *   AP-2026-0402  processed  -168h   -> rejected         processed-tab
 *   AP-2026-0398  processed   -96h   -> rejected         initiated-tab (mine, withdrawn n/a)
 *   AP-2026-0391  previously approved / rejected records.
 */

export const ORG_ID = '7d1c2a54-0000-4000-8000-000000000001';
export const SITE_ID = '7d1c2a54-0000-4000-8000-0000000000a1';
export const CURRENT_USER_ID = 'usr-0001';
export const CURRENT_USER_NAME = '周予安';
export const RULE_VERSION = 'pricing-rule-2.4.0';

const H = 3600 * 1000;

export interface SeedContext {
  /** Server "now" in epoch ms. Injected so tests/screenshots are deterministic. */
  now: number;
}

function iso(now: number, deltaMs: number): string {
  return new Date(now + deltaMs).toISOString();
}

function entity(id: string, createdAt: string, createdBy: string) {
  return { id, org_id: ORG_ID, site_id: SITE_ID, created_at: createdAt, created_by: createdBy,
    updated_at: createdAt, deleted_at: null as string | null };
}

interface LineSpec { deal: [number, number, number] }
function buildLines(p: string, deal: [number, number, number]) {
  return [
    { id: p + '-1', sku_name: '独立工位 · 开放区', unit: '位/月', qty: 20,
      standard_monthly_cents: 180000, rule_monthly_cents: 162000, deal_monthly_cents: deal[0] },
    { id: p + '-2', sku_name: '独立办公室 · 6 人间', unit: '间/月', qty: 2,
      standard_monthly_cents: 960000, rule_monthly_cents: 864000, deal_monthly_cents: deal[1] },
    { id: p + '-3', sku_name: '会议室包段 · 40 小时', unit: '套/月', qty: 1,
      standard_monthly_cents: 320000, rule_monthly_cents: 288000, deal_monthly_cents: deal[2] },
  ];
}

function lead(id: string, company: string, contact: string, title: string, now: number,
             followOffsets: number[], entries: Array<[string, string, string]>) {
  return {
    id, company_name: company, contact_name: contact, contact_title: title,
    follow_ups: entries.map((e, i) => ({
      id: id + '-f' + (i + 1), channel: e[0], author_name: e[1], at: iso(now, followOffsets[i]), summary: e[2],
    })),
  };
}

const LEADS = (now: number) => ({
  A: lead('lead-0001', '示例行远科技有限公司', '林叙', '行政总监', now,
    [-2 * H, -26 * H, -50 * H, -73 * H], [
      ['拜访', '陈屿', '带客户二次看场地，确认 6 人间需靠窗，客户同意先按 12 个月签约。'],
      ['电话', '陈屿', '电话确认预算上限为月均 2 万元，客户询问能否赠送会议室包段。'],
      ['微信', '陈屿', '发去第一版报价单，客户回复档位和面积合适，价格再谈谈。'],
      ['邮件', '陈屿', '寄出会员权益说明函（本条为第 4 条，详情只展示最近 3 条）。'],
    ]),
  B: lead('lead-0002', '示例云帆数据服务有限公司', '蓝禾', '运营负责人', now,
    [-1 * H, -30 * H, -72 * H], [
      ['电话', '唐眠', '预算确认，客户要求月均 1.58 万元，需走审批。'],
      ['微信', '唐眠', '客户补充：先签 6 个月试运营，续签再谈 12 个月。'],
      ['拜访', '唐眠', '陪同客户参观共享会议室与路演厅，客户对路演厅兴趣浓厚。'],
    ]),
  C: lead('lead-0003', '示例衡石智能装备有限公司', '邵延', '总经理', now,
    [-4 * H, -40 * H, -88 * H], [
      ['现场', '钱栖', '客户现场考察，提出 30 个工位 + 3 间独立办公室的打包需求。'],
      ['电话', '钱栖', '客户表示已同步竞品报价，希望我方能给出 18% 让利。'],
      ['邮件', '钱栖', '发送第三版报价，含首年付款方式的两个方案。'],
    ]),
  D: lead('lead-0004', '示例岚川文化传播有限公司', '祝朦', '联合创始人', now,
    [-3 * H, -33 * H, -60 * H], [
      ['微信', '苏尧', '客户确认接受 8.00% 档位让利，等待内部审批。'],
      ['电话', '苏尧', '客户询问合同能否 2 个月内生效，已答复可以。'],
      ['拜访', '苏尧', '首次拜访，客户团队 12 人，需求 10 个工位 + 1 间办公室。'],
    ]),
  E: lead('lead-0005', '示例星河医疗器械有限公司', '池念', '副总', now,
    [-6 * H, -36 * H, -66 * H], [
      ['邮件', '陈屿', '客户确认合同条款，要求将会议室包段写入首年服务清单。'],
      ['电话', '陈屿', '商务谈判第三轮，客户坚持 15.00% 让利。'],
      ['现场', '陈屿', '客户带财务一起看场地，确认押金与账期。'],
    ]),
  F: lead('lead-0006', '示例青禾教育科技有限公司', '简棠', 'CEO', now,
    [-2 * H, -48 * H, -80 * H], [
      ['微信', '唐眠', '客户希望 11 月初入驻，已告知需预留 5 个工作日布场。'],
      ['电话', '唐眠', '客户决定按 A 档位推进，询问是否有教育行业专项优惠。'],
      ['拜访', '唐眠', '初次拜访，客户规模 25 人，倾向开放区工位。'],
    ]),
  G: lead('lead-0007', '示例拾光影像工作室', '闻笙', '创始人', now,
    [-10 * H, -46 * H, -90 * H], [
      ['电话', '苏尧', '客户确认续租意向，希望沿用上一版价格。'],
      ['微信', '苏尧', '寄出续租方案，客户表示下周回复。'],
      ['拜访', '苏尧', '年度回访，客户满意度良好。'],
    ]),
  Hh: lead('lead-0008', '示例拓恒物流科技有限公司', '邬澜', '行政经理', now,
    [-8 * H, -52 * H, -96 * H], [
      ['邮件', '钱栖', '客户最终放弃本次搬迁计划，审批方案不再推进。'],
      ['电话', '钱栖', '客户内部预算缩减，需求面积减半。'],
      ['拜访', '钱栖', '首次拜访，客户原计划整层搬迁。'],
    ]),
});

interface RouteSpec { kind: 'standard' | 'escalated' | 'tierA'; bps: number; tier: string; months: number }
function route(spec: RouteSpec) {
  if (spec.kind === 'escalated') {
    return {
      rule_id: 'route-discount-escalation', rule_version: RULE_VERSION,
      summary: '让利率 > 15.00% 时上浮一级审批：跳过大区经理，直接送运营总监。',
      matched_conditions: ['discount_bps=' + spec.bps, 'tier=' + spec.tier, 'contract_months=' + spec.months, 'escalation=region_director_bypass'],
      escalated_reason: '让利率 18.00% 超过 15.00% 阈值，按规则跳过「大区经理」步骤。',
    };
  }
  if (spec.kind === 'tierA') {
    return {
      rule_id: 'route-standard-2step', rule_version: RULE_VERSION,
      summary: 'A 档位且让利率 <= 12.00%，走两级审批：销售主管 → 运营总监。',
      matched_conditions: ['tier=' + spec.tier, 'discount_bps=' + spec.bps, 'contract_months=' + spec.months],
    };
  }
  return {
    rule_id: 'route-standard-2step', rule_version: RULE_VERSION,
    summary: 'B 档位且让利率 <= 15.00%，走两级审批：销售主管 → 运营总监。',
    matched_conditions: ['tier=' + spec.tier, 'discount_bps=' + spec.bps, 'contract_months=' + spec.months],
  };
}

type Step = {
  step_no: number; role_name: string; approver_name: string | null; approver_title: string | null;
  action: 'submitted' | 'approved' | 'rejected' | 'skipped' | 'pending';
  comment: string | null; acted_at: string | null; skip_reason: string | null;
};

function stepSubmitted(now: number, off: number, name: string, title: string, comment: string): Step {
  return { step_no: 0, role_name: '提交', approver_name: name, approver_title: title,
    action: 'submitted', comment, acted_at: iso(now, off), skip_reason: null };
}

function standardChain(now: number, submitOff: number, submitter: string,
  managerOutcome: 'approved' | 'rejected' | null, managerAtOff: number | null, managerComment: string,
  level1: string, level1Title: string
): Step[] {
  const s1: Step = {
    step_no: 1, role_name: '销售主管', approver_name: level1, approver_title: level1Title,
    action: managerOutcome ?? 'pending',
    comment: managerOutcome === 'approved' ? managerComment : managerOutcome === 'rejected' ? managerComment : null,
    acted_at: managerAtOff !== null ? iso(now, managerAtOff) : null, skip_reason: null,
  };
  const s2: Step = {
    step_no: 2, role_name: '运营总监', approver_name: managerOutcome === 'rejected' ? '顾决' : CURRENT_USER_NAME,
    approver_title: '运营总监',
    action: managerOutcome === 'rejected' ? 'skipped' : 'pending',
    comment: null, acted_at: managerOutcome === 'rejected' ? iso(now, (managerAtOff ?? submitOff) + H) : null,
    skip_reason: managerOutcome === 'rejected'
      ? '上一环节已驳回，本级无需审批。' : null,
  };
  return [stepSubmitted(now, submitOff, submitter, '招商顾问', '客户已确认商务条款，申请审批。'), s1, s2];
}

export function buildSeed(ctx: SeedContext) {
  const now = ctx.now;
  const L = LEADS(now);

  const rows = [
    // ---------------- PENDING where I am the next approver ----------------
    { id: 'apv-0001', lead: L.A, submitter: '陈屿', submitOff: -61 * H,
      quoteNo: 'Q-2026-0421', version: 2, tier: 'B', bps: 1250,
      deal: [150000, 792000, 252000] as [number, number, number], months: 12, firstYear: 14328000,
      status: 'pending', route: route({ kind: 'standard', bps: 1250, tier: 'B', months: 12 }),
      chain: standardChain(now, -61 * H, '陈屿', 'approved', -55 * H, '客户预算匹配，同意上送。', '夏知', '销售主管'),
      diff: { previous_version: 1, discount_bps_before: 800, discount_bps_after: 1250,
        deal_monthly_cents_before: 1290000, deal_monthly_cents_after: 1194000,
        note: 'v1 被驳回：客户压价，让利率由 8.00% 提高到 12.50%。' } },
    { id: 'apv-0002', lead: L.B, submitter: '唐眠', submitOff: -7.5 * H,
      quoteNo: 'Q-2026-0418', version: 1, tier: 'A', bps: 1000,
      deal: [158400, 640000, 240000] as [number, number, number], months: 6, firstYear: 9456000,
      status: 'pending', route: route({ kind: 'tierA', bps: 1000, tier: 'A', months: 6 }),
      chain: standardChain(now, -7.5 * H, '唐眠', null, null, '', '夏知', '销售主管'),
      diff: null },
    { id: 'apv-0003', lead: L.C, submitter: '钱栖', submitOff: -30 * H,
      quoteNo: 'Q-2026-0417', version: 3, tier: 'C', bps: 1800,
      deal: [140000, 760000, 248000] as [number, number, number], months: 24, firstYear: 27460000,
      status: 'pending', route: route({ kind: 'escalated', bps: 1800, tier: 'C', months: 24 }),
      chain: [
        stepSubmitted(now, -30 * H, '钱栖', '招商顾问', '客户为 30 工位打包，申请 C 档位 18% 让利。'),
        { step_no: 1, role_name: '销售主管', approver_name: '夏知', approver_title: '销售主管',
          action: 'approved', comment: '客户为同业标杆，支持上送。', acted_at: iso(now, -27 * H), skip_reason: null },
        { step_no: 2, role_name: '大区经理', approver_name: '陆闻', approver_title: '大区经理',
          action: 'skipped', comment: null, acted_at: iso(now, -27 * H),
          skip_reason: '让利率 18.00% > 15.00% 阈值，规则「超阈值上浮」跳过本级，直接送运营总监。' },
        { step_no: 3, role_name: '运营总监', approver_name: CURRENT_USER_NAME, approver_title: '运营总监',
          action: 'pending', comment: null, acted_at: null, skip_reason: null },
      ],
      diff: { previous_version: 2, discount_bps_before: 1500, discount_bps_after: 1800,
        deal_monthly_cents_before: 1230000, deal_monthly_cents_after: 1148000,
        note: '客户以竞品报价施压，让利率再提 3.00%。' } },
    { id: 'apv-0004', lead: L.D, submitter: '苏尧', submitOff: -49.5 * H,
      quoteNo: 'Q-2026-0416', version: 1, tier: 'A', bps: 800,
      deal: [165600, 700000, 236000] as [number, number, number], months: 12, firstYear: 13152000,
      status: 'pending', route: route({ kind: 'standard', bps: 800, tier: 'A', months: 12 }),
      chain: standardChain(now, -49.5 * H, '苏尧', 'approved', -46 * H, '数据完整，同意。', '夏知', '销售主管'),
      diff: null },
    { id: 'apv-0005', lead: L.E, submitter: '陈屿', submitOff: -12 * H,
      quoteNo: 'Q-2026-0415', version: 2, tier: 'C', bps: 1500,
      deal: [146000, 780000, 250000] as [number, number, number], months: 12, firstYear: 13716000,
      status: 'pending', route: route({ kind: 'standard', bps: 1500, tier: 'C', months: 12 }),
      chain: standardChain(now, -12 * H, '陈屿', 'approved', -9 * H, '合同条款已核对。', '夏知', '销售主管'),
      diff: { previous_version: 1, discount_bps_before: 1000, discount_bps_after: 1500,
        deal_monthly_cents_before: 1240000, deal_monthly_cents_after: 1176000,
        note: 'v1 让利率 10.00%，客户要求追加至 15.00%。' } },

    // ---------------- I INITIATED (submitter = me) ----------------
    { id: 'apv-0006', lead: L.F, submitter: CURRENT_USER_NAME, submitOff: -36 * H,
      quoteNo: 'Q-2026-0411', version: 1, tier: 'A', bps: 1000,
      deal: [162000, 690000, 245000] as [number, number, number], months: 6, firstYear: 10092000,
      status: 'pending', route: route({ kind: 'tierA', bps: 1000, tier: 'A', months: 6 }),
      chain: standardChain(now, -36 * H, CURRENT_USER_NAME, 'approved', -30 * H, '客户资质已核验，同意上送。', '夏知', '销售主管'),
      diff: null },
    { id: 'apv-0007', lead: L.G, submitter: CURRENT_USER_NAME, submitOff: -72 * H,
      quoteNo: 'Q-2026-0409', version: 1, tier: 'A', bps: 1000,
      deal: [162000, 690000, 245000] as [number, number, number], months: 12, firstYear: 20184000,
      status: 'approved', route: route({ kind: 'tierA', bps: 1000, tier: 'A', months: 12 }),
      chain: (() => {
        const c = standardChain(now, -72 * H, CURRENT_USER_NAME, 'approved', -66 * H, '同意上送。', '夏知', '销售主管');
        c[2] = { ...c[2], action: 'approved', comment: '续租价格合理，同意。', acted_at: iso(now, -60 * H) };
        return c;
      })(),
      diff: null },
    { id: 'apv-0008', lead: L.Hh, submitter: CURRENT_USER_NAME, submitOff: -96 * H,
      quoteNo: 'Q-2026-0398', version: 1, tier: 'B', bps: 1250,
      deal: [150000, 792000, 252000] as [number, number, number], months: 12, firstYear: 14328000,
      status: 'rejected', route: route({ kind: 'standard', bps: 1250, tier: 'B', months: 12 }),
      chain: standardChain(now, -96 * H, CURRENT_USER_NAME, 'rejected', -92 * H, '客户预算缩减面积减半，请撤回重报。', '夏知', '销售主管'),
      diff: null },

    // ---------------- PROCESSED BY ME ----------------
    { id: 'apv-0009', lead: L.A, submitter: '苏尧', submitOff: -120 * H,
      quoteNo: 'Q-2026-0396', version: 1, tier: 'B', bps: 1100,
      deal: [152000, 800000, 256000] as [number, number, number], months: 12, firstYear: 14496000,
      status: 'approved', route: route({ kind: 'standard', bps: 1100, tier: 'B', months: 12 }),
      chain: (() => {
        const c = standardChain(now, -120 * H, '苏尧', 'approved', -116 * H, '同意。', '夏知', '销售主管');
        c[2] = { ...c[2], action: 'approved', comment: '价格在授权范围内，同意。', acted_at: iso(now, -110 * H) };
        return c;
      })(),
      diff: null },
    { id: 'apv-0010', lead: L.E, submitter: '陈屿', submitOff: -168 * H,
    quoteNo: 'Q-2026-0388', version: 1, tier: 'C', bps: 2000,
    deal: [140000, 740000, 240000], months: 12, firstYear: 13440000,
    status: 'rejected', route: route({ kind: 'escalated', bps: 2000, tier: 'C', months: 12 }),
    chain: [
      stepSubmitted(now, -168 * H, '陈屿', '招商顾问', '客户要求 20% 让利。'),
      { step_no: 1, role_name: '销售主管', approver_name: '夏知', approver_title: '销售主管',
        action: 'approved', comment: '业务真实，建议放宽。', acted_at: iso(now, -164 * H), skip_reason: null },
      { step_no: 2, role_name: '大区经理', approver_name: '陆闻', approver_title: '大区经理',
        action: 'skipped', comment: null, acted_at: iso(now, -164 * H),
        skip_reason: '让利率 20.00% > 15.00% 阈值，规则「超阈值上浮」跳过本级。' },
      { step_no: 3, role_name: '运营总监', approver_name: CURRENT_USER_NAME, approver_title: '运营总监',
        action: 'rejected', comment: '让利率超过授权上限 18%，且未附客户竞品报价证明，请补充材料后重新提交。',
        acted_at: iso(now, -160 * H), skip_reason: null },
    ],
    diff: null,
  }
  ];

  return rows.map((r: any) => {
    const submittedAt = iso(now, r.submitOff);
    const mine = r.submitter === CURRENT_USER_NAME;
    return {
      ...entity(r.id, submittedAt, mine ? CURRENT_USER_ID : 'usr-0002'),
      lead: r.lead,
      quote: { id: r.id + '-q', quote_no: r.quoteNo, version: r.version, tier: r.tier, discount_bps: r.bps,
        contract_total_cents: r.firstYear, first_year_cents: r.firstYear, contract_months: r.months,
        rule_version: RULE_VERSION, lines: buildLines(r.id + '-q', r.deal) },
      quote_no: r.quoteNo, quote_version: r.version, tier: r.tier, discount_bps: r.bps,
      contract_total_cents: r.firstYear, first_year_cents: r.firstYear,
      submitter_id: mine ? CURRENT_USER_ID : 'usr-0002', submitter_name: r.submitter,
      submitted_at: submittedAt, status: r.status, route: r.route, chain: r.chain, diff: r.diff,
      current_approver_id: CURRENT_USER_ID, current_approver_name: CURRENT_USER_NAME,
    };
  });
}
