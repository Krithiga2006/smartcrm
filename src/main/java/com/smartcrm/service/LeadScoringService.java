package com.smartcrm.service;

import java.time.LocalDateTime;

import org.springframework.stereotype.Service;

import com.smartcrm.entity.Lead;

@Service
public class LeadScoringService {

    public int calculateScore(Lead lead) {

        int score = 0;

        // 1. Business email: 15 points
        if (isBusinessEmail(lead.getEmail())) {
            score += 15;
        }

        // 2. Company information: 10 points
        if (hasValue(lead.getCompany())) {
            score += 10;
        }

        // 3. Decision-maker job title: 20 points
        if (isDecisionMaker(lead.getJobTitle())) {
            score += 20;
        }

        // 4. Referral source: 15 points
        if ("REFERRAL".equalsIgnoreCase(lead.getSource())) {
            score += 15;
        }

        // 5. High engagement: 20 points
        if ("HIGH".equalsIgnoreCase(lead.getEngagementLevel())) {
            score += 20;
        }

        // 6. Phone number: 10 points
        if (hasValue(lead.getPhone())) {
            score += 10;
        }

        // 7. Recent activity: 10 points
        if (hasRecentActivity(lead.getLastActivityAt())) {
            score += 10;
        }

        // Limit the maximum score to 100
        score = Math.min(score, 100);

        // Assign lead temperature
        lead.setLeadTemperature(classifyTemperature(score));

        return score;
    }

    // Classify lead temperature based on score
    String classifyTemperature(int score) {

        if (score >= 70) {
            return "HOT";
        } else if (score >= 40) {
            return "WARM";
        } else {
            return "COLD";
        }
    }

    private boolean isBusinessEmail(String email) {

        if (email == null || !email.contains("@")) {
            return false;
        }

        String domain = email.substring(email.lastIndexOf("@") + 1)
                .toLowerCase();

        return !domain.equals("gmail.com")
                && !domain.equals("yahoo.com")
                && !domain.equals("outlook.com")
                && !domain.equals("hotmail.com");
    }

    private boolean hasValue(String value) {
        return value != null && !value.isBlank();
    }

    private boolean isDecisionMaker(String jobTitle) {

        if (jobTitle == null) {
            return false;
        }

        String title = jobTitle.toLowerCase();

        return title.contains("ceo")
                || title.contains("director")
                || title.contains("manager")
                || title.contains("founder")
                || title.contains("owner")
                || title.contains("president");
    }

    private boolean hasRecentActivity(LocalDateTime lastActivityAt) {

        if (lastActivityAt == null) {
            return false;
        }

        LocalDateTime thirtyDaysAgo = LocalDateTime.now().minusDays(30);

        return !lastActivityAt.isBefore(thirtyDaysAgo)
                && !lastActivityAt.isAfter(LocalDateTime.now());
    }
}