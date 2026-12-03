
package com.smartcrm.controller;

import java.util.List;

import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import com.smartcrm.dto.LeadRequest;
import com.smartcrm.dto.LeadResponse;
import com.smartcrm.entity.Lead;
import com.smartcrm.service.LeadService;

import jakarta.validation.Valid;

@RestController
@RequestMapping("/api/leads")
public class LeadController {

    private final LeadService leadService;

    public LeadController(LeadService leadService) {
        this.leadService = leadService;
    }

    // Create a new lead
    @PostMapping
    public ResponseEntity<LeadResponse> createLead(
            @Valid @RequestBody LeadRequest request) {

        Lead lead = mapToEntity(request);

        Lead savedLead = leadService.createLead(lead);

        return ResponseEntity.status(HttpStatus.CREATED)
                .body(mapToResponse(savedLead));
    }

    // Retrieve all leads
    @GetMapping
    public ResponseEntity<List<LeadResponse>> getAllLeads() {

        List<LeadResponse> responses = leadService.getAllLeads()
                .stream()
                .map(this::mapToResponse)
                .toList();

        return ResponseEntity.ok(responses);
    }

    // Retrieve a lead by ID
    @GetMapping("/{id}")
    public ResponseEntity<LeadResponse> getLeadById(
            @PathVariable Long id) {

        Lead lead = leadService.getLeadById(id);

        return ResponseEntity.ok(mapToResponse(lead));
    }

    // Update an existing lead
    @PutMapping("/{id}")
    public ResponseEntity<LeadResponse> updateLead(
            @PathVariable Long id,
            @Valid @RequestBody LeadRequest request) {

        Lead updatedLead = mapToEntity(request);

        Lead savedLead = leadService.updateLead(id, updatedLead);

        return ResponseEntity.ok(mapToResponse(savedLead));
    }

    // Delete a lead
    @DeleteMapping("/{id}")
    public ResponseEntity<Void> deleteLead(
            @PathVariable Long id) {

        leadService.deleteLead(id);

        return ResponseEntity.noContent().build();
    }

    // Convert request DTO into entity
    private Lead mapToEntity(LeadRequest request) {

        Lead lead = new Lead();

        lead.setFirstName(request.getFirstName());
        lead.setLastName(request.getLastName());
        lead.setEmail(request.getEmail());
        lead.setPhone(request.getPhone());
        lead.setCompany(request.getCompany());
        lead.setSource(request.getSource());
        lead.setJobTitle(request.getJobTitle());
        lead.setEngagementLevel(request.getEngagementLevel());
        lead.setLastActivityAt(request.getLastActivityAt());

        return lead;
    }

    // Convert entity into response DTO
    private LeadResponse mapToResponse(Lead lead) {

        LeadResponse response = new LeadResponse();

        response.setId(lead.getId());
        response.setFirstName(lead.getFirstName());
        response.setLastName(lead.getLastName());
        response.setEmail(lead.getEmail());
        response.setPhone(lead.getPhone());
        response.setCompany(lead.getCompany());
        response.setSource(lead.getSource());
        response.setStatus(lead.getStatus());
        response.setScore(lead.getScore());
        response.setLeadTemperature(lead.getLeadTemperature());
        response.setCreatedAt(lead.getCreatedAt());
        response.setJobTitle(lead.getJobTitle());
        response.setEngagementLevel(lead.getEngagementLevel());
        response.setLastActivityAt(lead.getLastActivityAt());
        return response;
    }
}
