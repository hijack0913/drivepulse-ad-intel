import json
from datetime import datetime, timedelta, timezone
from sqlalchemy.orm import Session

from app.models import Article, DailyBriefing, Source


def seed_initial_data(db: Session):
    """Seed starter sources, curated demo intelligence items, and an initial briefing on first boot."""
    if db.query(Source).count() > 0:
        return

    now = datetime.now(timezone.utc)

    starter_sources = [
        Source(
            name="arXiv · 端到端与 VLA 智驾前沿",
            source_type="arxiv",
            target='(cat:cs.CV OR cat:cs.RO) AND ("autonomous driving" AND ("end-to-end" OR "vision-language-action" OR "VLA" OR "VLM"))',
            category="academic",
            description="自动追踪 arXiv 上端到端智驾与 VLA（视觉-语言-动作）大模型最新预印本论文",
            config_json=json.dumps({"max_results": 8}),
            enabled=True,
            last_status="就绪（点击「立即同步」可拉取最新论文）",
        ),
        Source(
            name="arXiv · 世界模型与占用网络 (World Model / Occ)",
            source_type="arxiv",
            target='(cat:cs.CV OR cat:cs.RO) AND ("autonomous driving" AND ("world model" OR "occupancy" OR "3D Gaussian" OR "BEV"))',
            category="academic",
            description="追踪自动驾驶世界模型、3D Occupancy 占用网络与 3DGS 闭环仿真最新学术进展",
            config_json=json.dumps({"max_results": 8}),
            enabled=True,
            last_status="就绪（点击「立即同步」可拉取最新论文）",
        ),
        Source(
            name="微信公众号 · 自动驾驶之心（WeWe-RSS 模板）",
            source_type="wechat_rss",
            target="http://localhost:4000/feeds/MP_WXS_autodrive_heart.atom",
            category="industry",
            description="示例配置：部署 WeWe-RSS 或 RSSHub 后，将此处地址替换为真实公众号订阅源并启用",
            config_json=json.dumps({"bridge": "wewe-rss", "max_items": 15}),
            enabled=False,
            last_status="待配置 RSS 桥接地址",
        ),
        Source(
            name="微信公众号 · 车东西 / 智东西（RSSHub 模板）",
            source_type="wechat_rss",
            target="http://localhost:1200/wechat/mp/msgalbum/example",
            category="industry",
            description="示例配置：填入你的自建 RSSHub / WeWe-RSS 公众号 Feed 地址后启用定时采集",
            config_json=json.dumps({"bridge": "rsshub", "max_items": 15}),
            enabled=False,
            last_status="待配置 RSS 桥接地址",
        ),
        Source(
            name="微信公众号商业接口 · 头部智驾号聚合（预留）",
            source_type="wechat_api",
            target="机器之心",
            category="industry",
            description="商业采集 API 适配器预留源（支持极致了 / 新榜 / 自定义 JSON API，配置密钥后启用）",
            config_json=json.dumps({"provider": "generic_json", "limit": 15}),
            enabled=False,
            last_status="待配置商业 API Key",
        ),
    ]

    db.add_all(starter_sources)
    db.flush()

    arxiv_src_1 = starter_sources[0]
    arxiv_src_2 = starter_sources[1]
    wechat_src_1 = starter_sources[2]
    wechat_src_2 = starter_sources[3]

    sample_articles = [
        Article(
            source_id=wechat_src_1.id,
            source_name="自动驾驶之心（示例情报）",
            source_type="wechat_rss",
            category="industry",
            title="一段式端到端与 VLA 加速量产上车：主流车企城区 NOA 架构演进深度复盘",
            url="https://mp.weixin.qq.com/s/demo-ad-e2e-vla-2026",
            author="自动驾驶之心",
            published_at=now - timedelta(hours=3),
            raw_content=(
                "过去一年，国内头部智驾团队纷纷从「感知+规控模块化」与「两段式端到端」迈向融合视觉-语言-动作（VLA）与强化学习后训练的新一代架构。"
                "一方面，车端借助稀疏 BEV/Occupancy 特征与 Diffusion 轨迹解码，大幅降低了复杂博弈场景的接管率；"
                "另一方面，云端世界模型（World Model）正成为闭环仿真与长尾 Corner Case 数据生成的核心基础设施，"
                "配合车端高算力芯片（如 NVIDIA Thor 与新一代国产大算力 SoC），城区车位到车位 NOA 正在向 15 万元级主流车型快速下沉。"
            ),
            ai_summary=(
                "文章系统复盘了头部车企智驾架构从两段式端到端向 VLA+强化学习后训练演进的趋势。"
                "核心亮点在于车端扩散轨迹生成与云端世界模型闭环仿真的协同，推动「车位到车位」城区 NOA 加速下沉至中端量产车型。"
            ),
            ai_highlights_json=json.dumps(
                [
                    "技术路线：两段式端到端向 VLA + RLHF/RL 后训练统一架构收敛",
                    "数据闭环：云端世界模型逐步取代传统规则仿真，专攻复杂长尾交互场景",
                    "商业化节奏：高阶城区 NOA 借助新一代高算力芯片向 15 万级走量车型普及",
                ],
                ensure_ascii=False,
            ),
            tags_json=json.dumps(["端到端", "VLA", "城市NOA"], ensure_ascii=False),
            relevance_score=96,
            ai_processed=True,
        ),
        Article(
            source_id=wechat_src_2.id,
            source_name="车东西（示例情报）",
            source_type="wechat_rss",
            category="industry",
            title="新一代智驾芯片算力竞赛打响：千 TOPS 平台与端侧大模型部署成本解析",
            url="https://mp.weixin.qq.com/s/demo-ad-chip-thor-j6-2026",
            author="车东西",
            published_at=now - timedelta(hours=8),
            raw_content=(
                "随着车端引入多模态视觉语言模型与更高分辨率的时序占用网络，智驾域控对内存带宽（Bandwidth）与 Transformer FP8/INT4 推理效率的要求急剧攀升。"
                "行业不仅关注峰值 TOPS，更聚焦真实端到端模型在舱驾一体平台上的端到端延迟（<80ms）与整车 BOM 成本控制。"
                "多家 Tier1 与主机厂自研芯片团队已启动面向 VLA 与稀疏注意力的专用硬件加速单元验证。"
            ),
            ai_summary=(
                "聚焦车端大模型上车后的算力瓶颈，指出竞争焦点已从单纯峰值 TOPS 转向显存带宽、FP8/INT4 量化推理效率与 80ms 内端到端延迟控制，"
                "舱驾一体与面向 VLA 的专用硬件加速正成为下一代量产平台标配。"
            ),
            ai_highlights_json=json.dumps(
                [
                    "瓶颈转移：车端 VLM/VLA 推理对显存带宽的敏感度超过纯算力峰值",
                    "工程指标：端到端延迟需控制在 80ms 以内，同时兼顾整车 BOM 成本",
                    "芯片趋势：原生支持 FP8 与稀疏注意力加速的新一代 SoC 进入定点高峰",
                ],
                ensure_ascii=False,
            ),
            tags_json=json.dumps(["算力芯片", "VLA", "量产与法规"], ensure_ascii=False),
            relevance_score=92,
            ai_processed=True,
        ),
        Article(
            source_id=arxiv_src_1.id,
            source_name=arxiv_src_1.name,
            source_type="arxiv",
            category="academic",
            title="EMMA: End-to-End Multimodal Model for Autonomous Driving",
            translated_title="EMMA：面向自动驾驶的端到端多模态大模型",
            url="https://arxiv.org/abs/2410.23262",
            author="Jyh-Jing Hwang, Runsheng Xu, Hubert Lin, Wei-Chih Hung, Jingwei Ji 等",
            published_at=now - timedelta(hours=12),
            raw_content=(
                "We introduce EMMA, an End-to-end Multimodal Model for Autonomous driving built upon a multimodal large language model foundation. "
                "EMMA directly maps raw camera sensor data into diverse driving-specific outputs, including planner trajectories, perception objects, and road graph elements, "
                "by recasting non-sensor inputs and outputs as natural language prompts. Using chain-of-thought reasoning, EMMA improves generalization in complex long-tail driving scenarios."
            ),
            ai_summary=(
                "Waymo 提出的端到端多模态智驾基础模型 EMMA，基于多模态大语言模型将原始环视相机输入直接映射为规划轨迹、3D 感知目标与道路拓扑，"
                "并引入思维链（Chain-of-Thought）推理显著增强长尾复杂场景的泛化能力。"
            ),
            ai_translation=(
                "本文提出了 EMMA，一种基于多模态大语言模型底座构建的端到端自动驾驶多模态模型。"
                "EMMA 将非传感器输入与输出统一重构为自然语言提示词，直接将原始相机传感器数据映射为多样化的驾驶任务输出，包括规划轨迹、感知目标与道路拓扑图元素。"
                "通过引入思维链推理，EMMA 显著提升了在复杂长尾驾驶场景中的泛化性能。"
            ),
            ai_highlights_json=json.dumps(
                [
                    "统一范式：将轨迹规划、3D 感知与道路拓扑全部统一为多模态文本 Token 生成",
                    "思维链驱动：在规划决策前输出场景语义解释，明显降低复杂长尾交互错误率",
                    "多任务共训：联合感知与规划监督信号相互增益，验证基础模型做端到端的可行性",
                ],
                ensure_ascii=False,
            ),
            tags_json=json.dumps(["端到端", "VLA"], ensure_ascii=False),
            relevance_score=97,
            ai_processed=True,
            arxiv_id="2410.23262",
            pdf_url="https://arxiv.org/pdf/2410.23262.pdf",
            code_url="",
        ),
        Article(
            source_id=arxiv_src_2.id,
            source_name=arxiv_src_2.name,
            source_type="arxiv",
            category="academic",
            title="Vista: A Generalizable Driving World Model with High Fidelity and Versatile Controllability",
            translated_title="Vista：高保真且多模态可控的通用自动驾驶世界模型",
            url="https://arxiv.org/abs/2405.17398",
            author="Shenyuan Gao, Jiazhi Yang, Li Chen, Kashyap Chitta, Yihang Qiu 等",
            published_at=now - timedelta(hours=20),
            raw_content=(
                "World models can foresee the outcomes of different actions, which is of paramount importance for autonomous driving. "
                "We present Vista, a generalizable driving world model with high fidelity and versatile controllability. "
                "Vista predicts high-resolution future driving videos at 10 Hz across diverse environments and supports multi-modal action controls including steering angles, speeds, trajectories, and goal points, "
                "enabling generalizable reward estimation for autonomous driving policies."
            ),
            ai_summary=(
                "OpenDriveLab 推出的高保真通用驾驶世界模型 Vista，可在多样城市场景下以 10Hz 预测高分辨率未来驾驶视频，"
                "支持方向盘转角、速度、轨迹与目标点等多模态动作控制，并可直接作为智驾策略的通用奖励评估器。"
            ),
            ai_translation=(
                "世界模型能够预测不同动作带来的未来结果，对自动驾驶至关重要。本文提出了 Vista，一个具备高保真度与多模态可控性的通用驾驶世界模型。"
                "Vista 能够在多样化环境下以 10Hz 预测高分辨率未来驾驶视频，并支持转向角、速度、轨迹和目标点等多种动作条件控制，从而为自动驾驶策略提供可泛化的奖励估计能力。"
            ),
            ai_highlights_json=json.dumps(
                [
                    "高时空一致性：引入动力学增强与结构保留损失，实现 10Hz 高清长时程未来帧预测",
                    "全谱系动作可控：统一兼容轨迹、速度、转角与高层指令四类控制条件",
                    "策略评估闭环：无需真实路测即可对不同规划候选轨迹计算通用奖励打分",
                ],
                ensure_ascii=False,
            ),
            tags_json=json.dumps(["世界模型", "仿真与数据"], ensure_ascii=False),
            relevance_score=95,
            ai_processed=True,
            arxiv_id="2405.17398",
            pdf_url="https://arxiv.org/pdf/2405.17398.pdf",
            code_url="https://github.com/OpenDriveLab/Vista",
        ),
        Article(
            source_id=arxiv_src_1.id,
            source_name=arxiv_src_1.name,
            source_type="arxiv",
            category="academic",
            title="DiffusionDrive: Truncated Diffusion Model for End-to-End Autonomous Driving",
            translated_title="DiffusionDrive：面向端到端自动驾驶的截断扩散规划模型",
            url="https://arxiv.org/abs/2411.15139",
            author="Bencheng Liao, Shaoyu Chen, Haoran Yin, Bo Jiang, Cheng Wang 等",
            published_at=now - timedelta(days=1, hours=4),
            raw_content=(
                "Recently, generative diffusion models have shown promise in modeling multi-modal driving behaviors, yet standard denoising requires dozens of steps and fails real-time vehicle latency constraints. "
                "We propose DiffusionDrive, which introduces a truncated diffusion policy anchored on multi-mode prior trajectories and an efficient cascade diffusion decoder. "
                "It achieves 45 FPS real-time inference while setting state-of-the-art closed-loop planning performance on NAVSIM."
            ),
            ai_summary=(
                "针对扩散策略在车端端到端规划中推理过慢的痛点，提出基于先验锚点轨迹的截断扩散（Truncated Diffusion）架构，"
                "仅需极少去噪步数即可实现 45 FPS 实时推理，并在 NAVSIM 闭环规划基准刷新 SOTA。"
            ),
            ai_translation=(
                "近期生成式扩散模型在建模多模态驾驶行为方面展现出巨大潜力，但标准去噪过程需要数十步迭代，难以满足实车实时延迟约束。"
                "本文提出 DiffusionDrive，引入基于多模态先验锚点轨迹的截断扩散策略与高效级联扩散解码器，在实现 45 FPS 实时推理的同时，在 NAVSIM 闭环规划基准上达到最先进水平。"
            ),
            ai_highlights_json=json.dumps(
                [
                    "实时性突破：从锚点高斯分布出发进行截断扩散，将去噪步数压缩至 2 步、达 45 FPS",
                    "解决模式坍塌：相比传统回归式端到端规划，更好地捕捉变道/绕行等多模态驾驶意图",
                    "工程落地友好：结构轻量且开源，可直接替换现有端到端模型中的轨迹解码头",
                ],
                ensure_ascii=False,
            ),
            tags_json=json.dumps(["端到端", "仿真与数据"], ensure_ascii=False),
            relevance_score=94,
            ai_processed=True,
            arxiv_id="2411.15139",
            pdf_url="https://arxiv.org/pdf/2411.15139.pdf",
            code_url="https://github.com/hustvl/DiffusionDrive",
        ),
    ]

    db.add_all(sample_articles)

    today_str = datetime.now().strftime("%Y-%m-%d")
    starter_briefing = DailyBriefing(
        date_str=today_str,
        title=f"智驾前沿每日情报简报 · {today_str}",
        content_md=(
            "## 今日核心速览\n\n"
            "- **架构收敛**：行业与学术界正同步向「端到端 + VLA 思维链 + 扩散轨迹解码」演进，车端实时性（45 FPS / <80ms）成为工程落地胜负手。\n"
            "- **世界模型进入闭环验证**：以 Vista 为代表的高保真多模态可控世界模型，正从纯视频生成走向规划策略的闭环仿真与奖励评估。\n"
            "- **算力瓶颈重构**：端侧大模型上车使智驾芯片竞争焦点从峰值 TOPS 转向显存带宽与 FP8/INT4 量化效率。\n\n"
            "## 行业与公众号动态\n\n"
            "1. **城区 NOA 架构升级**：头部车企正由两段式端到端向融合 VLA 与强化学习后训练的新一代架构演进，推动「车位到车位」功能向 15 万级主流车型下沉。\n"
            "2. **千 TOPS 平台与成本博弈**：舱驾一体与新一代国产/国际大算力芯片加速定点，端到端时延与整车 BOM 平衡成为核心议题。\n\n"
            "## 学术前沿精选\n\n"
            "- **EMMA**（`arXiv:2410.23262`）：将感知、拓扑与轨迹统一为多模态大模型 Token 输出，验证 CoT 推理对长尾场景的增益。\n"
            "- **DiffusionDrive**（`arXiv:2411.15139`）：截断扩散规划实现 45 FPS 实时多模态轨迹生成，显著缓解传统回归头的模式坍塌。\n"
            "- **Vista**（`arXiv:2405.17398`）：10Hz 高清可控驾驶世界模型，支持轨迹/速度/转角多条件控制与策略奖励估计。\n\n"
            "## 使用提示\n\n"
            "> 点击右上角「**立即同步**」即可实时拉取最新的 arXiv 智驾前沿论文；前往「**源与采集管理**」可配置你的 WeWe-RSS / RSSHub 微信公众号订阅源，或直接粘贴任意公众号文章链接入库。"
        ),
        article_count=len(sample_articles),
        academic_count=3,
        industry_count=2,
        generated_by="starter-demo",
    )
    db.add(starter_briefing)
    db.commit()
