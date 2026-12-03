
package com.smartcrm.dto;

import java.time.LocalDateTime;

public class LeadResponse {

    private Long id;
    private String firstName;
    private String lastName;
    private String email;
    private String phone;
    private String company;
    private String source;
    private String status;
    private Integer score;
    private String leadTemperature;
    private LocalDateTime createdAt;
    private String jobTitle;
private String engagementLevel;
private java.time.LocalDateTime lastActivityAt;

    public LeadResponse() {
    }

    // Getters and setters

    public Long getId() {
        return id;
    }

    public void setId(Long id) {
        this.id = id;
    }

    public String getFirstName() {
        return firstName;
    }

    public void setFirstName(String firstName) {
        this.firstName = firstName;
    }

    public String getLastName() {
        return lastName;
    }

    public void setLastName(String lastName) {
        this.lastName = lastName;
    }

    public String getEmail() {
        return email;
    }

    public void setEmail(String email) {
        this.email = email;
    }

    public String getPhone() {
        return phone;
    }

    public void setPhone(String phone) {
        this.phone = phone;
    }

    public String getCompany() {
        return company;
    }

    public void setCompany(String company) {
        this.company = company;
    }

    public String getSource() {
        return source;
    }

    public void setSource(String source) {
        this.source = source;
    }

    public String getStatus() {
        return status;
    }

    public void setStatus(String status) {
        this.status = status;
    }

    public Integer getScore() {
        return score;
    }

    public void setScore(Integer score) {
        this.score = score;
    }

    public LocalDateTime getCreatedAt() {
        return createdAt;
    }

    public void setCreatedAt(LocalDateTime createdAt) {
        this.createdAt = createdAt;
    }
    public String getJobTitle() {
    return jobTitle;
}

public void setJobTitle(String jobTitle) {
    this.jobTitle = jobTitle;
}

public String getEngagementLevel() {
    return engagementLevel;
}

public void setEngagementLevel(String engagementLevel) {
    this.engagementLevel = engagementLevel;
}

public java.time.LocalDateTime getLastActivityAt() {
    return lastActivityAt;
}

public void setLastActivityAt(java.time.LocalDateTime lastActivityAt) {
    this.lastActivityAt = lastActivityAt;
}
public String getLeadTemperature() {
    return leadTemperature;
}

public void setLeadTemperature(String leadTemperature) {
    this.leadTemperature = leadTemperature;
}
}
