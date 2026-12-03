package com.smartcrm.service;

import java.time.LocalDateTime;

import static org.junit.jupiter.api.Assertions.assertEquals;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;

import com.smartcrm.entity.Lead;
class LeadScoringServiceTest {

    private LeadScoringService leadScoringService;

    @BeforeEach
    void setUp() {
        leadScoringService = new LeadScoringService();
    }

    @Test
    void shouldReturnZeroForUnqualifiedLead() {

        Lead lead = new Lead();

        lead.setEmail("student@gmail.com");
        lead.setJobTitle("Student");
        lead.setSource("WEBSITE");
        lead.setEngagementLevel("LOW");

        int score = leadScoringService.calculateScore(lead);

        assertEquals(0, score);
        assertEquals("COLD", lead.getLeadTemperature());
    }
    @Test
void shouldReturnMaximumScoreForHighlyQualifiedLead() {

    Lead lead = new Lead();

    lead.setEmail("ceo@techcompany.com");
    lead.setCompany("Tech Company");
    lead.setJobTitle("CEO");
    lead.setSource("REFERRAL");
    lead.setEngagementLevel("HIGH");
    lead.setPhone("9876543210");
    lead.setLastActivityAt(
        LocalDateTime.now().minusDays(1)
    );

    int score = leadScoringService.calculateScore(lead);

    assertEquals(100, score);
    assertEquals("HOT", lead.getLeadTemperature());
}
@Test
void shouldReturnModerateScoreForWarmLead() {

    Lead lead = new Lead();

    lead.setEmail("manager@business.com");
    lead.setCompany("Business Solutions");
    lead.setJobTitle("Sales Manager");
    lead.setSource("WEBSITE");
    lead.setEngagementLevel("MEDIUM");
    lead.setPhone("9876501234");

    int score = leadScoringService.calculateScore(lead);

    assertEquals(55, score);
    assertEquals("WARM", lead.getLeadTemperature());
}
@Test
void shouldHandleMissingFields() {

    Lead lead = new Lead();

    int score = leadScoringService.calculateScore(lead);

    assertEquals(0, score);
    assertEquals("COLD", lead.getLeadTemperature());
}
@Test
void shouldNotAwardPointsForPersonalEmail() {

    Lead lead = new Lead();

    lead.setEmail("customer@gmail.com");

    int score = leadScoringService.calculateScore(lead);

    assertEquals(0, score);
    assertEquals("COLD", lead.getLeadTemperature());
}
@Test
void shouldAwardPointsForBusinessEmail() {

    Lead lead = new Lead();

    lead.setEmail("customer@techcompany.com");

    int score = leadScoringService.calculateScore(lead);

    assertEquals(15, score);
    assertEquals("COLD", lead.getLeadTemperature());
}
@Test
void shouldAwardPointsForRecentActivity() {

    Lead lead = new Lead();

    lead.setLastActivityAt(
        LocalDateTime.now().minusDays(10)
    );

    int score = leadScoringService.calculateScore(lead);

    assertEquals(10, score);
    assertEquals("COLD", lead.getLeadTemperature());
}
@Test
void shouldNotAwardPointsForExpiredActivity() {

    Lead lead = new Lead();

    lead.setLastActivityAt(
        LocalDateTime.now().minusDays(31)
    );

    int score = leadScoringService.calculateScore(lead);

    assertEquals(0, score);
    assertEquals("COLD", lead.getLeadTemperature());
}
@Test
void shouldNotAwardPointsForFutureActivity() {

    Lead lead = new Lead();

    lead.setLastActivityAt(
        LocalDateTime.now().plusDays(5)
    );

    int score = leadScoringService.calculateScore(lead);

    assertEquals(0, score);
    assertEquals("COLD", lead.getLeadTemperature());
}
@Test
void shouldAwardPointsForCompany() {

    Lead lead = new Lead();

    lead.setCompany("Tech Solutions");

    int score = leadScoringService.calculateScore(lead);

    assertEquals(10, score);
}
@Test
void shouldAwardPointsForDecisionMaker() {

    Lead lead = new Lead();

    lead.setJobTitle("CEO");

    int score = leadScoringService.calculateScore(lead);

    assertEquals(20, score);
}
@Test
void shouldAwardPointsForReferralSource() {

    Lead lead = new Lead();

    lead.setSource("REFERRAL");

    int score = leadScoringService.calculateScore(lead);

    assertEquals(15, score);
}
@Test
void shouldAwardPointsForHighEngagement() {

    Lead lead = new Lead();

    lead.setEngagementLevel("HIGH");

    int score = leadScoringService.calculateScore(lead);

    assertEquals(20, score);
}
@Test
void shouldAwardPointsForPhoneNumber() {

    Lead lead = new Lead();

    lead.setPhone("9876543210");

    int score = leadScoringService.calculateScore(lead);

    assertEquals(10, score);
}
@Test
void shouldNotAwardPointsForBlankFields() {

    Lead lead = new Lead();

    lead.setCompany("   ");
    lead.setPhone("   ");

    int score = leadScoringService.calculateScore(lead);

    assertEquals(0, score);
    assertEquals("COLD", lead.getLeadTemperature());
}
@Test
void shouldNotAwardPointsForNonDecisionMaker() {

    Lead lead = new Lead();

    lead.setJobTitle("Intern");

    int score = leadScoringService.calculateScore(lead);

    assertEquals(0, score);
}
@Test
void shouldNotAwardPointsForMediumEngagement() {

    Lead lead = new Lead();

    lead.setEngagementLevel("MEDIUM");

    int score = leadScoringService.calculateScore(lead);

    assertEquals(0, score);
}
@Test
void shouldHandleCaseInsensitiveScoring() {

    Lead lead = new Lead();

    lead.setEmail("customer@GMAIL.COM");
    lead.setJobTitle("cEo");
    lead.setSource("referral");
    lead.setEngagementLevel("high");

    int score = leadScoringService.calculateScore(lead);

    assertEquals(55, score);
    assertEquals("WARM", lead.getLeadTemperature());
}
@ParameterizedTest
@CsvSource({
    "0, COLD",
    "39, COLD",
    "40, WARM",
    "41, WARM",
    "69, WARM",
    "70, HOT",
    "71, HOT",
    "100, HOT"
})
void shouldClassifyTemperatureAtBoundaryValues(
        int score, String expectedTemperature) {

    String actualTemperature =
            leadScoringService.classifyTemperature(score);

    assertEquals(expectedTemperature, actualTemperature);
}
@Test
void shouldReclassifyLeadWhenInformationChanges() {

    Lead lead = new Lead();

    // Stage 1: Initially unqualified lead
    lead.setEmail("customer@gmail.com");
    lead.setJobTitle("Student");
    lead.setSource("WEBSITE");
    lead.setEngagementLevel("LOW");

    int initialScore =
            leadScoringService.calculateScore(lead);

    assertEquals(0, initialScore);
    assertEquals("COLD", lead.getLeadTemperature());

    // Stage 2: Lead becomes highly qualified
    lead.setEmail("customer@techcompany.com");
    lead.setCompany("Tech Company");
    lead.setJobTitle("CEO");
    lead.setSource("REFERRAL");
    lead.setEngagementLevel("HIGH");
    lead.setPhone("9876543210");
    lead.setLastActivityAt(
        LocalDateTime.now().minusDays(1)
    );

    int updatedScore =
            leadScoringService.calculateScore(lead);

    assertEquals(100, updatedScore);
    assertEquals("HOT", lead.getLeadTemperature());

    // Stage 3: Lead qualification decreases
    lead.setEmail("customer@gmail.com");
    lead.setCompany(null);
    lead.setJobTitle("Student");
    lead.setSource("WEBSITE");
    lead.setEngagementLevel("LOW");
    lead.setPhone(null);
    lead.setLastActivityAt(null);

    int reducedScore =
            leadScoringService.calculateScore(lead);

    assertEquals(0, reducedScore);
    assertEquals("COLD", lead.getLeadTemperature());
}
}