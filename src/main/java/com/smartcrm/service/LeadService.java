
package com.smartcrm.service;

import java.util.List;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.smartcrm.entity.Lead;
import com.smartcrm.exception.DuplicateResourceException;
import com.smartcrm.exception.ResourceNotFoundException;
import com.smartcrm.repository.LeadRepository;

@Service
@Transactional
public class LeadService {

    private final LeadRepository leadRepository;

    public LeadService(LeadRepository leadRepository) {
        this.leadRepository = leadRepository;
    }

    // Create a new lead
    public Lead createLead(Lead lead) {

        if (leadRepository.existsByEmail(lead.getEmail())) {
            throw new DuplicateResourceException(
                    "A lead with this email already exists"
            );
        }

        lead.setStatus("NEW");
        lead.setScore(0);
        lead.setId(null);

        return leadRepository.save(lead);
    }

    // Retrieve all leads
    @Transactional(readOnly = true)
    public List<Lead> getAllLeads() {
        return leadRepository.findAll();
    }

    // Retrieve a lead by ID
    @Transactional(readOnly = true)
    public Lead getLeadById(Long id) {

        return leadRepository.findById(id)
                .orElseThrow(() ->
                        new ResourceNotFoundException(
                                "Lead not found with ID: " + id
                        )
                );
    }

    // Update an existing lead
    public Lead updateLead(Long id, Lead updatedLead) {

        Lead existingLead = getLeadById(id);

        if (!existingLead.getEmail().equalsIgnoreCase(
                updatedLead.getEmail())) {

            if (leadRepository.existsByEmail(updatedLead.getEmail())) {
                throw new DuplicateResourceException(
                        "A lead with this email already exists"
                );
            }
        }

        existingLead.setFirstName(updatedLead.getFirstName());
        existingLead.setLastName(updatedLead.getLastName());
        existingLead.setEmail(updatedLead.getEmail());
        existingLead.setPhone(updatedLead.getPhone());
        existingLead.setCompany(updatedLead.getCompany());
        existingLead.setSource(updatedLead.getSource());

        return leadRepository.save(existingLead);
    }

    // Delete a lead
    public void deleteLead(Long id) {

        Lead lead = getLeadById(id);

        leadRepository.delete(lead);
    }
}
