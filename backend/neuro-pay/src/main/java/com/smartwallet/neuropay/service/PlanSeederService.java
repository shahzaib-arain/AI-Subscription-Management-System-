package com.smartwallet.neuropay.service;

import com.smartwallet.neuropay.entity.Merchant;
import com.smartwallet.neuropay.entity.Plan;
import com.smartwallet.neuropay.enums.BillingCycle;
import com.smartwallet.neuropay.repository.PlanRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.util.ArrayList;
import java.util.List;

/**
 * Seeds the 20-platform marketplace catalog in PostgreSQL with researched
 * monthly/yearly pricing, usage limits, and feature benefits. Idempotent per
 * merchant/plan so existing databases get new platforms & metadata without
 * duplicating existing rows.
 */
@Service
@RequiredArgsConstructor
@Slf4j
public class PlanSeederService {

    private final PlanRepository planRepository;
    private final MerchantService merchantService;

    private record Tier(
            String name,
            String description,
            String price,
            BillingCycle cycle,
            boolean popular,
            String usageLimits,
            List<String> benefits
    ) {
    }

    @Transactional
    public void seedCatalogIfEmpty() {
        merchantService.backfillKnownWebsites();

        List<Plan> newPlans = new ArrayList<>();

        newPlans.addAll(syncTiersFor("Netflix", "🎬", "Entertainment", List.of(
                new Tier("Standard with Ads", "1080p HD · 2 devices · ad-supported", "8.99", BillingCycle.MONTHLY, false,
                        "2 simultaneous streams · 1080p Full HD",
                        List.of("Unlimited movies, TV shows & mobile games", "Watch on 2 supported devices at a time", "Download on 2 supported devices")),
                new Tier("Standard", "1080p HD · 2 devices · ad-free", "19.99", BillingCycle.MONTHLY, true,
                        "2 simultaneous streams · Ad-free 1080p",
                        List.of("Ad-free movies, series & games", "Watch & download on 2 devices", "Add 1 extra member option")),
                new Tier("Premium", "4K Ultra HD + Spatial Audio · 4 devices", "26.99", BillingCycle.MONTHLY, false,
                        "4 simultaneous streams · 4K HDR + Spatial Audio",
                        List.of("Ultra HD (4K) + HDR streaming", "Netflix Spatial Audio", "Download on up to 6 devices"))
        )));

        newPlans.addAll(syncTiersFor("ChatGPT", "🤖", "AI Tools", List.of(
                new Tier("Go", "Expanded messaging & file uploads", "8.00", BillingCycle.MONTHLY, false,
                        "Higher GPT-4o message limits than Free",
                        List.of("Expanded access to GPT-4o & tools", "Faster response times", "File & image uploads")),
                new Tier("Plus", "Priority access · Deep Research & Voice", "20.00", BillingCycle.MONTHLY, true,
                        "5x Free message cap · Reasoning & Voice",
                        List.of("Access to o-series reasoning & GPT-4o", "Deep Research, Voice Mode & Data Analysis", "Custom GPTs & image generation")),
                new Tier("Pro", "Unlimited advanced intelligence", "100.00", BillingCycle.MONTHLY, false,
                        "Unlimited standard & high-compute reasoning",
                        List.of("Unlimited access to flagship reasoning models", "Extended Sora video & Deep Research quotas", "Priority compute at peak hours"))
        )));

        newPlans.addAll(syncTiersFor("Claude", "🧠", "AI Tools", List.of(
                new Tier("Pro", "5x Free usage · Sonnet & Opus access", "20.00", BillingCycle.MONTHLY, true,
                        "5x Free message cap · Priority bandwidth",
                        List.of("Access to Claude Sonnet, Opus & Haiku", "Projects, Artifacts & Code execution", "Early access to new Claude features")),
                new Tier("Pro Annual", "Billed yearly · save $40/year", "200.00", BillingCycle.YEARLY, false,
                        "5x Free message cap · Annual billing",
                        List.of("All Claude Pro features for 12 months", "Projects & team-ready Artifacts", "2 months free vs monthly billing")),
                new Tier("Max", "20x usage for power workflows", "100.00", BillingCycle.MONTHLY, false,
                        "20x Pro capacity · Heavy coding & research",
                        List.of("20x expanded usage limits", "Extended context & agentic coding", "Highest priority during peak demand"))
        )));

        newPlans.addAll(syncTiersFor("Gemini", "✨", "AI Tools", List.of(
                new Tier("Google AI Pro", "2TB storage · Gemini Advanced", "19.99", BillingCycle.MONTHLY, true,
                        "Expanded Gemini Pro/Ultra limits + 2 TB",
                        List.of("Gemini in Gmail, Docs, Sheets & Slides", "2 TB Google One cloud storage", "Deep Research & 1M token context")),
                new Tier("Google AI Pro Annual", "Annual plan · 2TB + Gemini Pro", "199.99", BillingCycle.YEARLY, false,
                        "Expanded Gemini limits + 2 TB for 1 year",
                        List.of("Full Workspace AI integration", "2 TB shared family storage", "Save $39.89/year vs monthly"))
        )));

        newPlans.addAll(syncTiersFor("Spotify", "🎵", "Music", List.of(
                new Tier("Individual", "1 account · ad-free music", "12.99", BillingCycle.MONTHLY, false,
                        "1 account · 15 hrs/mo audiobooks",
                        List.of("Ad-free music listening", "Download up to 10,000 tracks/device", "Lossless & high-quality streaming")),
                new Tier("Duo", "2 accounts under one roof", "18.99", BillingCycle.MONTHLY, false,
                        "2 Premium accounts · Duo Mix",
                        List.of("2 separate ad-free Premium accounts", "Offline playback for both users", "15 hrs/mo audiobook listening")),
                new Tier("Family", "Up to 6 accounts · Kids app", "21.99", BillingCycle.MONTHLY, true,
                        "Up to 6 accounts · Explicit filter",
                        List.of("Up to 6 individual Premium accounts", "Spotify Kids & parental controls", "Offline downloads for every member"))
        )));

        newPlans.addAll(syncTiersFor("YouTube Premium", "▶️", "Entertainment", List.of(
                new Tier("Individual", "Ad-free YouTube + YouTube Music", "15.99", BillingCycle.MONTHLY, true,
                        "1 account · Offline & background play",
                        List.of("Ad-free videos across all devices", "Background play & offline downloads", "YouTube Music Premium included")),
                new Tier("Individual Annual", "12 months ad-free YouTube", "159.99", BillingCycle.YEARLY, false,
                        "1 account · Annual savings",
                        List.of("All Individual Premium benefits for 1 year", "YouTube Music Premium included", "Save over $31/year")),
                new Tier("Family", "Up to 5 family members", "26.99", BillingCycle.MONTHLY, false,
                        "Up to 5 household accounts",
                        List.of("Share ad-free YouTube with 5 members", "Background play & offline downloads", "YouTube Music Premium for everyone"))
        )));

        newPlans.addAll(syncTiersFor("iCloud+", "🍎", "Storage", List.of(
                new Tier("50GB", "Personal cloud backup", "0.99", BillingCycle.MONTHLY, false,
                        "50 GB encrypted storage · 5 family members",
                        List.of("iCloud Private Relay & Hide My Email", "Custom email domain support", "HomeKit Secure Video (1 camera)")),
                new Tier("200GB", "Share storage with family", "2.99", BillingCycle.MONTHLY, true,
                        "200 GB encrypted storage · Family Sharing",
                        List.of("200 GB shared across up to 5 family members", "Private Relay & Hide My Email", "HomeKit Secure Video (up to 5 cameras)")),
                new Tier("2TB", "Power users & 4K backups", "9.99", BillingCycle.MONTHLY, false,
                        "2 TB encrypted storage · Unlimited cameras",
                        List.of("2 TB family-sharable storage", "Unlimited HomeKit Secure Video cameras", "Full device & photo library backup"))
        )));

        newPlans.addAll(syncTiersFor("Google One", "📦", "Storage", List.of(
                new Tier("Basic 100GB", "Drive, Gmail & Photos", "1.99", BillingCycle.MONTHLY, true,
                        "100 GB storage · Up to 5 family members",
                        List.of("100 GB shared across Drive, Gmail & Photos", "Share with up to 5 family members", "Google Photos extra editing features")),
                new Tier("Standard 200GB", "More space + Store rewards", "2.99", BillingCycle.MONTHLY, false,
                        "200 GB storage · 3% Google Store back",
                        List.of("200 GB shared cloud storage", "3% back in Google Store rewards", "Dark web monitoring alerts")),
                new Tier("Premium 2TB Annual", "2TB storage · annual plan", "99.99", BillingCycle.YEARLY, false,
                        "2 TB storage · 10% Google Store back",
                        List.of("2 TB across all Google apps", "10% back on Google Store purchases", "Workspace premium video features"))
        )));

        newPlans.addAll(syncTiersFor("Microsoft 365", "💼", "Productivity", List.of(
                new Tier("Personal", "1 user · 1TB OneDrive + Office", "6.99", BillingCycle.MONTHLY, true,
                        "1 user · 1 TB OneDrive · 5 devices",
                        List.of("Word, Excel, PowerPoint, Outlook & OneNote", "1 TB OneDrive cloud storage", "Microsoft Defender advanced security")),
                new Tier("Family", "Up to 6 users · 6TB OneDrive", "9.99", BillingCycle.MONTHLY, false,
                        "Up to 6 people · 1 TB each (6 TB total)",
                        List.of("Desktop & mobile Office apps for 6 people", "6 TB total OneDrive storage", "Family Safety location & screen controls")),
                new Tier("Business Standard", "Teams, Exchange & SharePoint", "14.00", BillingCycle.MONTHLY, false,
                        "Per user · Custom domain email + 1 TB",
                        List.of("Business-class email & Microsoft Teams", "Webinars & SharePoint collaboration", "Desktop Office apps across 5 devices"))
        )));

        newPlans.addAll(syncTiersFor("Adobe CC", "🎨", "Design", List.of(
                new Tier("Photography 1TB", "Photoshop & Lightroom + 1TB", "19.99", BillingCycle.MONTHLY, false,
                        "1 TB cloud storage · 250 generative credits/mo",
                        List.of("Photoshop & Lightroom on desktop/iPad", "1 TB Creative Cloud storage", "Adobe Firefly generative fill")),
                new Tier("Single App", "Any 1 flagship Adobe app", "22.99", BillingCycle.MONTHLY, false,
                        "100 GB cloud storage · 1 Creative Cloud app",
                        List.of("Choice of Photoshop, Premiere Pro, or Illustrator", "Adobe Fonts & Portfolio included", "100 GB cloud storage")),
                new Tier("All Apps Standard", "20+ Creative Cloud apps", "54.99", BillingCycle.MONTHLY, true,
                        "100 GB storage · 20+ apps · 1,000 AI credits",
                        List.of("Photoshop, Illustrator, Premiere, After Effects & more", "1,000 monthly generative AI credits", "Adobe Fonts, Behance & cloud libraries"))
        )));

        newPlans.addAll(syncTiersFor("Figma", "✏️", "Design", List.of(
                new Tier("Professional", "Unlimited Figma files & libraries", "20.00", BillingCycle.MONTHLY, true,
                        "Unlimited files & version history · Full seat",
                        List.of("Unlimited Figma & FigJam files", "Shared team component libraries", "Dev Mode & advanced prototyping")),
                new Tier("Professional Annual", "Annual Full seat · save 20%", "192.00", BillingCycle.YEARLY, false,
                        "Unlimited files · $16/mo billed yearly",
                        List.of("All Professional design & Dev Mode tools", "Audio conversations & branching", "Save $48/year vs monthly")),
                new Tier("Organization", "Design systems & org security", "55.00", BillingCycle.MONTHLY, false,
                        "Org-wide design systems · SAML SSO",
                        List.of("Centralized design systems & analytics", "Design system branching & merging", "SAML SSO & private plugins"))
        )));

        newPlans.addAll(syncTiersFor("Canva", "🖌️", "Design", List.of(
                new Tier("Pro", "100M+ assets · Brand Kit & Magic AI", "18.00", BillingCycle.MONTHLY, true,
                        "1 user · 1 TB cloud storage · Magic Studio",
                        List.of("100M+ premium photos, videos & templates", "1-click Background Remover & Magic Resize", "Brand Kits & social media scheduler")),
                new Tier("Pro Annual", "Annual Canva Pro · save $72/yr", "144.00", BillingCycle.YEARLY, false,
                        "1 user · 1 TB storage · $12/mo equivalent",
                        List.of("Full Canva Pro & Magic Studio suite", "1 TB storage for brand assets", "Save 33% with yearly billing")),
                new Tier("Business", "Team collaboration & approvals", "25.00", BillingCycle.MONTHLY, false,
                        "Per seat · Brand controls & workflows",
                        List.of("Shared brand templates & approval flows", "Team analytics & AI content tools", "1 TB storage per team member"))
        )));

        newPlans.addAll(syncTiersFor("Notion", "📝", "Productivity", List.of(
                new Tier("Plus", "Unlimited blocks & file uploads", "12.00", BillingCycle.MONTHLY, true,
                        "Unlimited blocks & uploads · 30-day history",
                        List.of("Unlimited collaborative blocks & file uploads", "30-day page version history", "100 guest collaborators & custom sites")),
                new Tier("Plus Annual", "Annual Notion Plus", "120.00", BillingCycle.YEARLY, false,
                        "Unlimited blocks · $10/mo billed yearly",
                        List.of("All Notion Plus features for 12 months", "Synced databases & automations", "Save $24/year vs monthly")),
                new Tier("Business", "SAML SSO & private teamspaces", "24.00", BillingCycle.MONTHLY, false,
                        "90-day page history · 250 guests",
                        List.of("Private teamspaces & bulk PDF export", "SAML SSO & advanced page analytics", "90-day version history"))
        )));

        newPlans.addAll(syncTiersFor("GitHub Copilot", "💻", "Developer", List.of(
                new Tier("Pro", "Unlimited completions & AI chat", "10.00", BillingCycle.MONTHLY, true,
                        "Unlimited completions · Monthly agent credits",
                        List.of("Unlimited inline code completions", "Claude, GPT & Gemini models in IDE chat", "CLI & Pull Request summaries")),
                new Tier("Pro Annual", "Annual Copilot Pro · save $20/yr", "100.00", BillingCycle.YEARLY, false,
                        "Unlimited completions · 12 months",
                        List.of("All Copilot Pro IDE & CLI features", "2 months free with annual billing", "Priority access to coding agents")),
                new Tier("Pro+", "Higher AI agent allowances", "39.00", BillingCycle.MONTHLY, false,
                        "Expanded premium model & agent credits",
                        List.of("Higher monthly premium model allowances", "Multi-file autonomous coding agent", "All flagship reasoning models included"))
        )));

        newPlans.addAll(syncTiersFor("AWS", "☁️", "Cloud", List.of(
                new Tier("Lightsail Starter", "2GB RAM · 60GB SSD · 3TB transfer", "12.00", BillingCycle.MONTHLY, false,
                        "2 vCPU · 2 GB RAM · 60 GB NVMe SSD",
                        List.of("Predictable flat monthly cloud VPS", "Static IP, DNS & firewall included", "3 TB monthly data transfer")),
                new Tier("Developer Cloud", "Managed compute & RDS tier", "49.00", BillingCycle.MONTHLY, true,
                        "Managed EC2 + RDS PostgreSQL bundle",
                        List.of("Automated backups & CloudWatch alerts", "SSL load balancer & IAM security", "99.95% uptime SLA")),
                new Tier("Production Stack", "Auto-scaling & high availability", "124.50", BillingCycle.MONTHLY, false,
                        "Multi-AZ auto-scaling · 10 TB egress",
                        List.of("Multi-AZ failover & auto-scaling", "WAF DDoS protection & KMS encryption", "24/7 cloud infrastructure monitoring"))
        )));

        newPlans.addAll(syncTiersFor("Dropbox", "📁", "Storage", List.of(
                new Tier("Plus", "2TB personal cloud storage", "11.99", BillingCycle.MONTHLY, true,
                        "2 TB storage · 30-day file recovery",
                        List.of("2,000 GB encrypted cloud storage", "30-day version history & file recovery", "Dropbox Replay & Transfer up to 50 GB")),
                new Tier("Plus Annual", "2TB storage · save $24/year", "119.88", BillingCycle.YEARLY, false,
                        "2 TB storage · $9.99/mo equivalent",
                        List.of("2 TB personal cloud & auto-backup", "Remote device wipe & PDF editing", "Save $24/year vs monthly")),
                new Tier("Standard", "3TB team workspace", "18.00", BillingCycle.MONTHLY, false,
                        "3 TB pooled storage · 180-day recovery",
                        List.of("3 TB team storage & shared folders", "180-day file recovery & admin console", "Built-in e-signature requests"))
        )));

        newPlans.addAll(syncTiersFor("Zoom Workplace", "📹", "Productivity", List.of(
                new Tier("Pro", "30-hr meetings & AI Companion", "16.99", BillingCycle.MONTHLY, true,
                        "100 participants · 30-hr limit · 10 GB cloud",
                        List.of("Meetings up to 30 hours per session", "10 GB cloud recording storage", "Zoom AI Companion meeting summaries")),
                new Tier("Pro Annual", "Annual Zoom Pro · save $33/yr", "169.92", BillingCycle.YEARLY, false,
                        "100 participants · $14.16/mo equivalent",
                        List.of("All Zoom Pro & AI Companion features", "Team Chat, Docs & Clips included", "Save 16% with annual billing")),
                new Tier("Business", "300 participants & branding", "21.99", BillingCycle.MONTHLY, false,
                        "300 participants · Custom domain & SSO",
                        List.of("Host up to 300 participants", "Company branding & managed domains", "Unlimited whiteboards & scheduler"))
        )));

        newPlans.addAll(syncTiersFor("Grammarly", "✍️", "Productivity", List.of(
                new Tier("Pro Monthly", "Full-sentence rewrites & 2,000 AI prompts", "30.00", BillingCycle.MONTHLY, false,
                        "2,000 AI prompts/mo · Plagiarism checker",
                        List.of("Full-sentence clarity & tone rewrites", "Plagiarism & citation detection", "2,000 generative AI prompts per month")),
                new Tier("Pro Annual", "Annual Grammarly Pro · save 60%", "144.00", BillingCycle.YEARLY, true,
                        "2,000 AI prompts/mo · $12/mo equivalent",
                        List.of("All Grammarly Pro writing & AI features", "Works across browser, desktop & mobile", "Save $216/year vs monthly billing"))
        )));

        newPlans.addAll(syncTiersFor("LinkedIn Premium", "🔗", "Career", List.of(
                new Tier("Premium Career", "InMail, insights & AI job coach", "39.99", BillingCycle.MONTHLY, true,
                        "5 InMail credits/mo · 365-day profile viewers",
                        List.of("See who viewed your profile (365 days)", "AI resume & interview preparation", "Full access to LinkedIn Learning courses")),
                new Tier("Career Annual", "Annual Premium Career · save 50%", "239.88", BillingCycle.YEARLY, false,
                        "5 InMail credits/mo · $19.99/mo equivalent",
                        List.of("All Premium Career & Learning features", "Top Applicant job insights", "Save $240/year vs monthly")),
                new Tier("Premium Business", "15 InMails & company insights", "69.99", BillingCycle.MONTHLY, false,
                        "15 InMail credits/mo · Unlimited browsing",
                        List.of("15 monthly InMail messages", "Unlimited People Browsing & company growth data", "LinkedIn Learning included"))
        )));

        newPlans.addAll(syncTiersFor("Coursera Plus", "🎓", "Education", List.of(
                new Tier("Monthly", "10,000+ courses & certificates", "59.00", BillingCycle.MONTHLY, false,
                        "Unlimited courses · Cancel anytime",
                        List.of("Unlimited access to 10,000+ courses", "Google, Meta, IBM & university certificates", "Hands-on Guided Projects included")),
                new Tier("Annual", "Full year unlimited learning", "399.00", BillingCycle.YEARLY, true,
                        "Unlimited courses · Save $309/year vs monthly",
                        List.of("12 months of unlimited courses & Specializations", "Earn shareable Professional Certificates", "Best value for continuous upskilling"))
        )));

        if (!newPlans.isEmpty()) {
            planRepository.saveAll(newPlans);
            log.info("Marketplace catalog seeded/updated with {} new plan(s)", newPlans.size());
        }
    }

    private List<Plan> syncTiersFor(String merchantName, String emoji, String category, List<Tier> tiers) {
        Merchant merchant = merchantService.getOrCreate(merchantName, emoji, category);
        List<Plan> existingPlans = planRepository.findByMerchantId(merchant.getId());
        List<Plan> toInsert = new ArrayList<>();

        for (Tier tier : tiers) {
            Plan match = existingPlans.stream()
                    .filter(p -> p.getName().equalsIgnoreCase(tier.name()))
                    .findFirst()
                    .orElse(null);

            if (match != null) {
                boolean dirty = false;
                if (match.getUsageLimits() == null || match.getUsageLimits().isBlank()) {
                    match.setUsageLimits(tier.usageLimits());
                    dirty = true;
                }
                if (match.getBenefits() == null || match.getBenefits().isEmpty()) {
                    match.setBenefits(new ArrayList<>(tier.benefits()));
                    dirty = true;
                }
                if (dirty) {
                    planRepository.save(match);
                }
            } else {
                toInsert.add(Plan.builder()
                        .merchant(merchant)
                        .name(tier.name())
                        .description(tier.description())
                        .price(new BigDecimal(tier.price()))
                        .currency("USD")
                        .billingCycle(tier.cycle())
                        .popular(tier.popular())
                        .usageLimits(tier.usageLimits())
                        .benefits(new ArrayList<>(tier.benefits()))
                        .build());
            }
        }
        return toInsert;
    }
}
